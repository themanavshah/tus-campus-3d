/* Map review: a tool for noting what is wrong on the map. index.html loads it only when the page
   address has ?review in it, so normal visitors never see it. It uses window.__campus.review.
   Written for Sahir Sharma's copy of the map at sahir.fyi/campus.
   Two ways to make a note, and neither asks for the phone's location:
   - Photo here: go to a spot on the map, tap it and take a photo of the real view. The note is placed
     at the middle of the screen, where you were looking, with the photo attached.
   - Review map: tap a spot on the map, then write what is wrong there and add photos.
   Each note keeps where it was made (building, floor, inside or outside, the exact point, the view)
   and a picture of the map. Notes stay on this device until Copy notes copies them, Download .txt
   saves them, or Word report saves them with every photo. */
(function () {
  "use strict";
  var KEY = "ss-campus-review-v1";
  var TYPES = ["Wall should be open", "Should be glass", "Missing", "Wrong shape or place", "Door or way in", "Other"];
  var PHOTO_MAX = 1280, SHOT_MAX = 1024, CHAT_MB = 10;
  var build = (document.querySelector('script[src*="/assets/index-"]') || {}).src || "";
  build = (build.match(/index-([\w-]+)\.js/) || [])[1] || "unknown";

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { notes: [] }; } catch (e) { return { notes: [] }; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  var state = load();
  state.notes.forEach(function (n) { n.photos = n.photos || []; });
  var placing = false, open = false, draft = null, editing = -1, moving = false;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function api() { return window.__campus && window.__campus.ready && window.__campus.review; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function each(sel, fn) { Array.prototype.forEach.call(card.querySelectorAll(sel), fn); }

  // ------------------------------------------------------------ photo store (IndexedDB, on this device)
  // Photos are too big for localStorage, so each one is kept here by id: { type, w, h, data: ArrayBuffer }.
  var dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      var r = indexedDB.open("ss-campus-review", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("files"); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function store(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction("files", mode), req = fn(t.objectStore("files"));
        t.oncomplete = function () { res(req && req.result); };
        t.onerror = t.onabort = function () { rej(t.error); };
      });
    });
  }
  function putFile(id, v) { return store("readwrite", function (s) { s.put(v, id); }); }
  function getFile(id) { return store("readonly", function (s) { return s.get(id); }); }
  function delFiles(ids) { return ids.length ? store("readwrite", function (s) { ids.forEach(function (id) { s.delete(id); }); }) : Promise.resolve(); }
  function filesOf(n) { return (n.photos || []).map(function (p) { return p.id; }).concat(n.shot ? [n.shot.id] : []); }

  function canvasToFile(c, q) {
    return new Promise(function (res, rej) {
      c.toBlob(function (b) {
        if (!b) { rej(new Error("no image")); return; }
        b.arrayBuffer().then(function (data) { res({ type: "image/jpeg", w: c.width, h: c.height, data: data }); }, rej);
      }, "image/jpeg", q);
    });
  }
  // Shrink a photo from the camera or gallery to web size. Browsers turn it the right way up when drawing.
  function shrink(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var s = Math.min(1, PHOTO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        canvasToFile(c, 0.78).then(res, rej);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("not an image")); };
      img.src = url;
    });
  }
  // A picture of the map as it is now, with the note's pin drawn on it.
  function mapShot(n, label) {
    var a = api(); if (!a || !a.snapshot) return Promise.resolve(null);
    var s = a.snapshot(SHOT_MAX), g = s.image.getContext("2d"), p = n.point && a.project(n.point.x, n.point.y, n.point.z);
    if (p && p.front) {
      var x = (p.x - s.left) * s.scale, y = (p.y - s.top) * s.scale, r = 14;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = "#F2C14E"; g.fill();
      g.lineWidth = 3; g.strokeStyle = "#0D1526"; g.stroke();
      g.fillStyle = "#0D1526"; g.font = "700 15px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(label, x, y + 1);
    }
    return canvasToFile(s.image, 0.72);
  }

  // ------------------------------------------------------------ look
  var css = document.createElement("style");
  css.textContent =
    ".cr-bar{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:60;display:flex;gap:8px;font:600 14px/1.2 system-ui,sans-serif}" +
    ".cr-btn{border:0;border-radius:999px;padding:10px 16px;background:#0D1526;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.25);cursor:pointer;font:inherit;white-space:nowrap}" +
    ".cr-btn--on{background:#F2C14E;color:#0D1526}.cr-btn--ghost{background:#fff;color:#0D1526}.cr-btn--photo{background:#1F4FD8;display:inline-flex;align-items:center}" +
    ".cr-catch{position:fixed;inset:0;z-index:55;cursor:crosshair;background:rgba(242,193,78,.06)}" +
    ".cr-hint{position:fixed;left:50%;top:60px;transform:translateX(-50%);z-index:60;width:max-content;max-width:calc(100vw - 24px);text-align:center;background:#0D1526;color:#fff;border-radius:10px;padding:8px 12px;font:500 13px system-ui,sans-serif}" +
    ".cr-hint button{display:block;margin:8px auto 0;border:0;border-radius:999px;padding:8px 14px;background:#F2C14E;color:#0D1526;font:700 13px system-ui,sans-serif;cursor:pointer}" +
    ".cr-pin{position:fixed;z-index:50;width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50%;background:#F2C14E;color:#0D1526;border:2px solid #0D1526;font:700 12px/20px system-ui,sans-serif;text-align:center;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.3)}" +
    ".cr-pin--draft{background:#1F4FD8;color:#fff}" +
    ".cr-card{position:fixed;left:50%;top:60px;transform:translateX(-50%);z-index:61;width:min(380px,calc(100vw - 24px));max-height:calc(100vh - 80px);overflow:auto;background:#fff;color:#0D1526;border-radius:14px;padding:14px;box-shadow:0 10px 30px rgba(0,0,0,.3);font:400 13px/1.4 system-ui,sans-serif}" +
    ".cr-card h4{margin:0 0 4px;font-size:15px}.cr-card p{margin:0 0 8px;color:#5B6578}" +
    ".cr-types{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}.cr-types button{border:1px solid #D9DFEA;background:#F4F6FA;border-radius:999px;padding:6px 10px;font:600 12px system-ui,sans-serif;cursor:pointer;color:#0D1526}" +
    ".cr-types button[aria-pressed=true]{background:#0D1526;color:#fff;border-color:#0D1526}" +
    ".cr-card textarea{width:100%;min-height:70px;box-sizing:border-box;border:1px solid #D9DFEA;border-radius:8px;padding:8px;font:13px system-ui,sans-serif;margin:0 0 8px}" +
    ".cr-row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px}.cr-row button,.cr-row label{flex:1;border:0;border-radius:8px;padding:10px;font:600 13px system-ui,sans-serif;cursor:pointer;background:#E8EEF8;color:#0D1526;text-align:center;white-space:nowrap}" +
    ".cr-row .cr-main{background:#1F4FD8;color:#fff}.cr-row input{display:none}" +
    ".cr-photos{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}.cr-photos div{position:relative}" +
    ".cr-photos img{width:72px;height:72px;object-fit:cover;border-radius:8px;display:block}" +
    ".cr-photos button{position:absolute;top:2px;right:2px;border:0;border-radius:50%;width:22px;height:22px;background:#0D1526;color:#fff;font:700 13px/22px system-ui,sans-serif;cursor:pointer;padding:0}" +
    ".cr-list{margin:0 0 10px;padding-left:20px}.cr-list li{margin-bottom:8px}.cr-list small{color:#5B6578;display:block}" +
    ".cr-list button{border:0;background:none;color:#1F4FD8;font:600 12px system-ui,sans-serif;cursor:pointer;padding:0;margin-left:6px}.cr-list .cr-del{color:#B3261E}" +
    ".cr-out{width:100%;min-height:100px;margin-top:8px}";
  document.head.appendChild(css);

  var bar = document.createElement("div"); bar.className = "cr-bar";
  var mark = document.createElement("button"); mark.type = "button"; mark.className = "cr-btn";
  var list = document.createElement("button"); list.type = "button"; list.className = "cr-btn cr-btn--ghost";
  var shoot = document.createElement("label"); shoot.className = "cr-btn cr-btn--photo";
  shoot.innerHTML = "<span>Photo here</span><input type='file' accept='image/*' capture='environment' hidden>";
  bar.appendChild(shoot); bar.appendChild(mark); bar.appendChild(list);
  var catcher = document.createElement("div"); catcher.className = "cr-catch"; catcher.hidden = true;
  var hint = document.createElement("div"); hint.className = "cr-hint"; hint.hidden = true;
  var card = document.createElement("div"); card.className = "cr-card"; card.hidden = true;
  var pins = document.createElement("div");
  document.body.appendChild(pins); document.body.appendChild(catcher); document.body.appendChild(hint); document.body.appendChild(card); document.body.appendChild(bar);

  function setHint(text) { hint.textContent = text; }
  function flash(text) { hint.hidden = false; setHint(text); setTimeout(function () { if (!placing) hint.hidden = true; }, 2600); }

  function renderBar() {
    mark.textContent = placing ? "Cancel" : "Review map";
    mark.classList.toggle("cr-btn--on", placing);
    list.textContent = "Notes (" + state.notes.length + ")";
    catcher.hidden = !placing; hint.hidden = !placing;
    if (placing) setHint(moving ? "Tap where the pin should go." : "Tap the spot you want to note.");
  }

  // ------------------------------------------------------------ Photo here
  // The spot is fixed when the button is tapped, before the camera opens: whatever is in the middle
  // of the screen, or failing that the point the view is taken from.
  var shotSpot = null;
  function spotNow() {
    var a = api(), c = a.where(), hit = a.probe(window.innerWidth / 2, window.innerHeight / 2);
    return { point: hit || { x: c.camera.x, y: c.camera.y, z: c.camera.z, building: c.building || null, part: "view" }, where: c };
  }
  function addPhotos(files, onto) {
    return files.reduce(function (chain, file) {
      return chain.then(function () {
        return shrink(file).then(function (f) {
          var id = uid();
          return putFile(id, f).then(function () { added.push(id); onto.photos.push({ id: id }); });
        }).catch(function () {});
      });
    }, Promise.resolve());
  }
  var shootInput = shoot.querySelector("input"), shootText = shoot.querySelector("span");
  shoot.addEventListener("click", function (e) {
    if (!api()) { e.preventDefault(); shootText.textContent = "Map still loading"; setTimeout(function () { shootText.textContent = "Photo here"; }, 1200); return; }
    if (e.target === shootInput) return;
    shotSpot = draft ? null : spotNow(); // with a note open, the photos join that note instead
  });
  shootInput.addEventListener("change", function () {
    var picked = Array.prototype.slice.call(shootInput.files || []);
    shootInput.value = "";
    if (!picked.length) return;
    if (draft) {
      var ta = card.querySelector("textarea"); if (ta) draft.text = ta.value;
      addPhotos(picked, draft).then(function () { if (open && draft) showDraft(); });
      return;
    }
    var at = shotSpot || spotNow();
    placing = false; moving = false; renderBar();
    closeCard();
    draft = { id: uid(), type: "Other", text: "", point: at.point, where: at.where, photos: [], at: new Date().toISOString(), byPhoto: true };
    editing = -1;
    shootText.textContent = "Adding photo...";
    addPhotos(picked, draft).then(function () { shootText.textContent = "Photo here"; if (draft) showDraft(); });
  });

  // A new spot for the draft: a fresh note, or the pin of the note being written or edited moved.
  function setPoint(point) {
    var a = api();
    if (moving && draft) {
      draft.point = point; draft.where = a.where(); draft.moved = true; draft.byPhoto = false; moving = false;
    } else {
      draft = { id: uid(), type: "Other", text: "", point: point, where: a.where(), photos: [], at: new Date().toISOString() };
      editing = -1;
    }
    showDraft();
  }

  // ------------------------------------------------------------ text
  function whereText(n) {
    var w = n.where || {}, bits = [];
    if (n.point && n.point.building) bits.push(n.point.building);
    else if (w.building) bits.push(w.building);
    if (w.floor) bits.push(w.floor);
    bits.push(w.mode === "inside" ? "inside" + (w.place ? ", " + w.place : "") : w.mode === "map" ? "map view" : "outside, on the walk" + (w.place ? " (" + w.place + ")" : ""));
    return bits.join(", ");
  }
  function noteLines(n, i) {
    var p = n.point || {}, c = (n.where || {}).camera || {}, out = [(i + 1) + ") [" + n.type + "] " + (n.text || "(no text)"), "Where: " + whereText(n)];
    out.push("Point: x " + p.x + ", y " + p.y + ", z " + p.z + (p.part ? " (" + p.part + ")" : ""));
    out.push("Seen from: x " + c.x + ", y " + c.y + ", z " + c.z + ", facing " + c.yaw + " degrees, pitch " + c.pitch);
    if (n.byPhoto) out.push("Placed by Photo here: the middle of the screen when the photo was taken");
    if (n.photos && n.photos.length) out.push("Photos: " + n.photos.length + " (in the Word report)");
    return out;
  }
  function title() { return "Campus map review: " + state.notes.length + " note" + (state.notes.length === 1 ? "" : "s") + " (build " + build + ")"; }
  function message() {
    var lines = [title(), ""];
    state.notes.forEach(function (n, i) { lines = lines.concat(noteLines(n, i), [""]); });
    return lines.join("\n");
  }

  function copy(text, done) {
    var finished = false;
    function once() { if (!finished) { finished = true; done(); } }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta); once();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(once, fallback);
      setTimeout(function () { if (!finished) fallback(); }, 1500);
    } else fallback();
  }

  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name; a.style.display = "none";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }
  function stamp() {
    var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes());
  }

  // ------------------------------------------------------------ Word report (.docx, built here with no library)
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  // A plain zip with every file stored, not compressed (JPEGs do not shrink further anyway).
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = typeof f.data === "string" ? enc.encode(f.data) : new Uint8Array(f.data), crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(c.buffer, name);
      offset += 30 + name.length + data.length;
    });
    var size = central.reduce(function (s, x) { return s + x.byteLength; }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, size, true); e.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [e.buffer]), { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  function xml(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function para(text, o) {
    o = o || {};
    var rpr = (o.bold ? "<w:b/>" : "") + (o.size ? "<w:sz w:val='" + o.size + "'/>" : "") + (o.grey ? "<w:color w:val='5B6578'/>" : "");
    return "<w:p>" + (o.space ? "<w:pPr><w:spacing w:before='" + o.space + "'/></w:pPr>" : "") +
      "<w:r>" + (rpr ? "<w:rPr>" + rpr + "</w:rPr>" : "") + "<w:t xml:space='preserve'>" + xml(text) + "</w:t></w:r></w:p>";
  }
  function picture(rid, n, f, maxIn) {
    var emu = 914400, w = Math.min(maxIn * emu, f.w * 9525), h = Math.round(w * f.h / f.w);
    if (h > 7 * emu) { w = Math.round(w * 7 * emu / h); h = 7 * emu; }
    w = Math.round(w);
    return "<w:p><w:r><w:drawing><wp:inline><wp:extent cx='" + w + "' cy='" + h + "'/><wp:docPr id='" + n + "' name='Picture " + n + "'/>" +
      "<a:graphic xmlns:a='http://schemas.openxmlformats.org/drawingml/2006/main'><a:graphicData uri='http://schemas.openxmlformats.org/drawingml/2006/picture'>" +
      "<pic:pic xmlns:pic='http://schemas.openxmlformats.org/drawingml/2006/picture'><pic:nvPicPr><pic:cNvPr id='" + n + "' name='image" + n + ".jpeg'/><pic:cNvPicPr/></pic:nvPicPr>" +
      "<pic:blipFill><a:blip r:embed='" + rid + "'/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>" +
      "<pic:spPr><a:xfrm><a:off x='0' y='0'/><a:ext cx='" + w + "' cy='" + h + "'/></a:xfrm><a:prstGeom prst='rect'><a:avLst/></a:prstGeom></pic:spPr></pic:pic>" +
      "</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>";
  }
  function report() {
    var ids = [];
    state.notes.forEach(function (n) { ids = ids.concat(filesOf(n)); });
    return Promise.all(ids.map(function (id) { return getFile(id).catch(function () { return null; }); })).then(function (got) {
      var files = {}, media = [], rels = [], body = [], pic = 0;
      ids.forEach(function (id, i) { files[id] = got[i]; });
      function addImage(id, maxIn, caption) {
        var f = files[id]; if (!f || !f.data) return;
        pic++;
        var rid = "rId" + (pic + 10);
        media.push({ name: "word/media/image" + pic + ".jpeg", data: f.data });
        rels.push("<Relationship Id='" + rid + "' Type='http://schemas.openxmlformats.org/officeDocument/2006/relationships/image' Target='media/image" + pic + ".jpeg'/>");
        if (caption) body.push(para(caption, { grey: true, space: 120 }));
        body.push(picture(rid, pic, f, maxIn));
      }
      var when = new Date().toLocaleString("en-IE", { dateStyle: "long", timeStyle: "short" });
      body.push(para("Campus map review", { bold: true, size: 40 }));
      body.push(para(state.notes.length + " note" + (state.notes.length === 1 ? "" : "s") + ", made " + when + ", map build " + build + ".", { grey: true }));
      state.notes.forEach(function (n, i) {
        body.push(para((i + 1) + ". " + n.type, { bold: true, size: 30, space: 360 }));
        body.push(para(n.text || "(no text)"));
        noteLines(n, i).slice(1).forEach(function (l) { body.push(para(l, { grey: true, size: 18 })); });
        if (n.shot) addImage(n.shot.id, 6, "Map view, with the pin:");
        (n.photos || []).forEach(function (p, k) { addImage(p.id, 6, "Photo " + (k + 1) + ":"); });
      });
      var ns = "xmlns:w='http://schemas.openxmlformats.org/wordprocessingml/2006/main' xmlns:r='http://schemas.openxmlformats.org/officeDocument/2006/relationships' " +
        "xmlns:wp='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'";
      var doc = "<?xml version='1.0' encoding='UTF-8' standalone='yes'?><w:document " + ns + "><w:body>" + body.join("") +
        "<w:sectPr><w:pgSz w:w='11906' w:h='16838'/><w:pgMar w:top='1134' w:right='1134' w:bottom='1134' w:left='1134' w:header='709' w:footer='709' w:gutter='0'/></w:sectPr></w:body></w:document>";
      return zip([
        { name: "[Content_Types].xml", data: "<?xml version='1.0' encoding='UTF-8' standalone='yes'?><Types xmlns='http://schemas.openxmlformats.org/package/2006/content-types'>" +
          "<Default Extension='rels' ContentType='application/vnd.openxmlformats-package.relationships+xml'/><Default Extension='xml' ContentType='application/xml'/>" +
          "<Default Extension='jpeg' ContentType='image/jpeg'/>" +
          "<Override PartName='/word/document.xml' ContentType='application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'/></Types>" },
        { name: "_rels/.rels", data: "<?xml version='1.0' encoding='UTF-8' standalone='yes'?><Relationships xmlns='http://schemas.openxmlformats.org/package/2006/relationships'>" +
          "<Relationship Id='rId1' Type='http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument' Target='word/document.xml'/></Relationships>" },
        { name: "word/document.xml", data: doc },
        { name: "word/_rels/document.xml.rels", data: "<?xml version='1.0' encoding='UTF-8' standalone='yes'?><Relationships xmlns='http://schemas.openxmlformats.org/package/2006/relationships'>" + rels.join("") + "</Relationships>" }
      ].concat(media));
    });
  }

  // ------------------------------------------------------------ cards
  function photoStrip() {
    return "<div class='cr-photos'>" + draft.photos.map(function (p, i) {
      return "<div><img alt='Photo " + (i + 1) + "' data-id='" + esc(p.id) + "'><button type='button' data-i='" + i + "' aria-label='Remove photo " + (i + 1) + "'>&times;</button></div>";
    }).join("") + "</div>";
  }
  function fillThumbs() {
    each(".cr-photos img", function (img) {
      getFile(img.getAttribute("data-id")).then(function (f) {
        if (!f) return;
        var url = URL.createObjectURL(new Blob([f.data], { type: f.type }));
        img.onload = function () { URL.revokeObjectURL(url); };
        img.src = url;
      });
    });
  }

  var added = []; // photos taken for the open card, removed again if it is cancelled
  function showDraft() {
    open = true;
    card.hidden = false;
    var keepText = card.querySelector("textarea") ? card.querySelector("textarea").value : null;
    card.innerHTML =
      "<h4>" + (editing >= 0 ? "Note " + (editing + 1) : "New note") + "</h4><p>" + esc(whereText(draft)) + (draft.byPhoto ? "<br>Placed where you were looking when you took the photo. Use Move pin if it is off." : "") + "</p>" +
      "<div class='cr-types'>" + TYPES.map(function (t) { return "<button type='button' aria-pressed='" + (draft.type === t) + "'>" + esc(t) + "</button>"; }).join("") + "</div>" +
      "<textarea placeholder='What is wrong here, and what should it be?'></textarea>" + photoStrip() +
      "<div class='cr-row'><label>Take photo<input type='file' accept='image/*' capture='environment'></label><label>From gallery<input type='file' accept='image/*' multiple></label></div>" +
      "<div class='cr-row'><button type='button' class='cr-move'>Move pin</button></div>" +
      "<div class='cr-row'><button type='button' class='cr-main'>Save note</button><button type='button' class='cr-cancel'>Cancel</button></div>";
    var ta = card.querySelector("textarea");
    ta.value = keepText != null ? keepText : draft.text;
    fillThumbs();
    each(".cr-types button", function (b) {
      b.addEventListener("click", function () {
        draft.type = b.textContent;
        each(".cr-types button", function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      });
    });
    each(".cr-photos button", function (b) {
      b.addEventListener("click", function () {
        var p = draft.photos.splice(+b.getAttribute("data-i"), 1)[0];
        if (added.indexOf(p.id) >= 0) delFiles([p.id]);
        else (draft.dropped = draft.dropped || []).push(p.id);
        showDraft();
      });
    });
    each("input[type=file]", function (input) {
      var label = input.parentNode;
      input.addEventListener("change", function () {
        var picked = Array.prototype.slice.call(input.files || []);
        if (!picked.length) return;
        label.firstChild.textContent = "Adding " + picked.length + "...";
        draft.text = ta.value;
        addPhotos(picked, draft).then(function () { if (open && draft) showDraft(); });
      });
    });
    card.querySelector(".cr-move").addEventListener("click", function () {
      draft.text = ta.value; moving = true; placing = true; card.hidden = true; renderBar();
    });
    card.querySelector(".cr-main").addEventListener("click", function (e) {
      draft.text = ta.value.trim();
      if (!draft.text && draft.type === "Other" && !draft.photos.length) { ta.focus(); return; }
      e.target.textContent = "Saving..."; e.target.disabled = true;
      var n = draft, i = editing >= 0 ? editing : state.notes.length, old = n.shot ? [n.shot.id] : [];
      var fresh = !n.shot || n.moved;
      if (fresh && api()) n.where = api().where(); // the view the map picture is taken from
      var snap = fresh ? mapShot(n, String(i + 1)).catch(function () { return null; }) : Promise.resolve(null);
      snap.then(function (f) {
        if (!f) return null;
        var id = uid();
        return putFile(id, f).then(function () { n.shot = { id: id }; delFiles(old); }, function () { return null; });
      }).then(function () {
        if (n.dropped) delFiles(n.dropped);
        delete n.dropped; delete n.moved;
        if (editing >= 0) state.notes[editing] = n; else state.notes.push(n);
        save(); added = []; draft = null; editing = -1; closeCard(); renderBar();
      });
    });
    card.querySelector(".cr-cancel").addEventListener("click", cancelDraft);
    if (keepText == null && editing < 0) setTimeout(function () { ta.focus(); }, 50);
  }
  function cancelDraft() {
    delFiles(added); added = [];
    draft = null; editing = -1; moving = false; closeCard();
  }

  function showList() {
    open = true;
    card.hidden = false;
    var n = state.notes.length, photos = state.notes.reduce(function (s, x) { return s + (x.photos || []).length; }, 0);
    card.innerHTML =
      "<h4>Map notes</h4><p>These stay on this device until you send them." + (photos ? " " + photos + " photo" + (photos === 1 ? "" : "s") + " go in the Word report." : "") + "</p>" +
      (n ? "<ol class='cr-list'>" + state.notes.map(function (x, i) {
        var k = (x.photos || []).length;
        return "<li><b>" + esc(x.type) + "</b>: " + esc(x.text || "(no text)") +
          "<button type='button' class='cr-edit' data-i='" + i + "'>Edit</button><button type='button' class='cr-del' data-i='" + i + "' aria-label='Delete note " + (i + 1) + "'>Delete</button>" +
          "<small>" + esc(whereText(x)) + (x.byPhoto ? ", from a photo" : "") + (k ? ", " + k + " photo" + (k === 1 ? "" : "s") : "") + "</small></li>";
      }).join("") + "</ol>" : "<p>No notes yet. Tap Photo here to snap the real view where you are on the map, or Review map and then a spot.</p>") +
      "<div class='cr-row'><button type='button' class='cr-main cr-doc'>Word report</button></div>" +
      "<div class='cr-row'><button type='button' class='cr-send'>Copy notes</button><button type='button' class='cr-file'>Download .txt</button></div>" +
      "<div class='cr-row'><button type='button' class='cr-clear'>Clear all</button><button type='button' class='cr-cancel'>Close</button></div>";
    each(".cr-edit", function (b) {
      b.addEventListener("click", function () {
        editing = +b.getAttribute("data-i");
        draft = JSON.parse(JSON.stringify(state.notes[editing]));
        draft.photos = draft.photos || [];
        card.innerHTML = ""; showDraft();
      });
    });
    each(".cr-del", function (b) {
      b.addEventListener("click", function () {
        var gone = state.notes.splice(+b.getAttribute("data-i"), 1)[0];
        delFiles(filesOf(gone)); save(); renderBar(); showList();
      });
    });
    card.querySelector(".cr-doc").addEventListener("click", function (e) {
      if (!state.notes.length) { e.target.textContent = "Nothing to put in it"; return; }
      e.target.textContent = "Making the report..."; e.target.disabled = true;
      report().then(function (blob) {
        download(blob, "campus-review-" + stamp() + ".docx");
        var mb = blob.size / 1048576;
        e.target.disabled = false;
        e.target.textContent = "Downloaded (" + (mb < 1 ? Math.max(1, Math.round(mb * 1024)) + " KB" : mb.toFixed(1) + " MB") + "). Send it on";
        if (mb > CHAT_MB) card.querySelector("p").textContent = "The report is over " + CHAT_MB + " MB, which chat apps may refuse. Send it in two parts: download it, delete the first half of the notes, then download again.";
      }, function () { e.target.disabled = false; e.target.textContent = "Couldn't make the report. Try again"; });
    });
    card.querySelector(".cr-send").addEventListener("click", function (e) {
      if (!state.notes.length) { e.target.textContent = "Nothing to send"; return; }
      var text = message();
      copy(text, function () {
        e.target.textContent = "Copied. Paste it where you need it";
        var box = card.querySelector(".cr-out") || document.createElement("textarea");
        box.className = "cr-out"; box.readOnly = true; box.value = text;
        card.appendChild(box);
      });
    });
    card.querySelector(".cr-file").addEventListener("click", function (e) {
      if (!state.notes.length) { e.target.textContent = "Nothing to download"; return; }
      download(new Blob([message()], { type: "text/plain;charset=utf-8" }), "campus-review-" + stamp() + ".txt");
      e.target.textContent = "Downloaded. Send it on";
    });
    card.querySelector(".cr-clear").addEventListener("click", function () {
      if (!confirm("Clear all map notes and their photos on this device?")) return;
      var ids = [];
      state.notes.forEach(function (x) { ids = ids.concat(filesOf(x)); });
      delFiles(ids); state.notes = []; save(); renderBar(); showList();
    });
    card.querySelector(".cr-cancel").addEventListener("click", closeCard);
  }

  function closeCard() { open = false; card.hidden = true; card.innerHTML = ""; }

  mark.addEventListener("click", function () {
    if (!api()) { mark.textContent = "Map still loading"; setTimeout(renderBar, 1200); return; }
    if (placing && moving) { placing = false; moving = false; renderBar(); showDraft(); return; }
    if (draft) cancelDraft(); else closeCard();
    placing = !placing; renderBar();
  });
  list.addEventListener("click", function () {
    if (draft) cancelDraft();
    placing = false; moving = false; renderBar();
    if (open) closeCard(); else showList();
  });

  catcher.addEventListener("click", function (e) {
    var a = api(); if (!a) return;
    var hit = a.probe(e.clientX, e.clientY);
    if (!hit) { setHint("Nothing there to note. Try again on a building or the ground."); return; }
    placing = false; renderBar();
    setPoint(hit);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && (placing || open)) { placing = false; moving = false; if (draft) cancelDraft(); else closeCard(); renderBar(); }
  });

  // numbered pins that stay on their spots as the view moves
  function drawPins() {
    var a = api(), all = state.notes.slice();
    if (draft) { if (editing >= 0) all[editing] = draft; else all.push(draft); }
    while (pins.children.length < all.length) { var d = document.createElement("div"); d.className = "cr-pin"; pins.appendChild(d); }
    while (pins.children.length > all.length) pins.removeChild(pins.lastChild);
    all.forEach(function (n, i) {
      var el = pins.children[i], s = a && n.point ? a.project(n.point.x, n.point.y, n.point.z) : null;
      el.hidden = !s || !s.front;
      el.classList.toggle("cr-pin--draft", n === draft);
      if (s) { el.style.left = s.x + "px"; el.style.top = s.y + "px"; }
      el.textContent = n === draft && editing < 0 ? "+" : String(i + 1);
    });
    requestAnimationFrame(drawPins);
  }
  renderBar();
  requestAnimationFrame(drawPins);
})();
