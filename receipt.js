/* Mouni's Touch 2.7.2 — A5 order receipt PNG (1748×2480 px, 300 DPI). */
(function (root) {
  const W = 1748, H = 2480;
  const money = value => Number(value || 0).toLocaleString('fr-FR') + ' DA';
  const safe = value => String(value == null ? '' : value);
  function formatReceiptDate(value) {
    if (value instanceof Date && !isNaN(value.getTime())) {
      const year = value.getFullYear();
      if (year < 1901) return '';
      return String(value.getDate()).padStart(2,'0') + '/' + String(value.getMonth()+1).padStart(2,'0') + '/' + year;
    }
    const raw = safe(value).trim();
    if (!raw || /\b1899\b|à convenir|a convenir/i.test(raw)) return '';
    let match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) return match[3] + '/' + match[2] + '/' + match[1];
    match = raw.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/);
    if (match) return String(match[1]).padStart(2,'0') + '/' + String(match[2]).padStart(2,'0') + '/' + match[3];
    const parsed = new Date(raw);
    if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 1901) return String(parsed.getDate()).padStart(2,'0') + '/' + String(parsed.getMonth()+1).padStart(2,'0') + '/' + parsed.getFullYear();
    return '';
  }
  function formatReceiptTime(value) {
    if (value instanceof Date && !isNaN(value.getTime())) {
      if (value.getFullYear() < 1901) {
        const legacyTime = String(value).match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\b/);
        if (legacyTime) return String(Number(legacyTime[1])).padStart(2,'0') + ':' + legacyTime[2];
      }
      return String(value.getHours()).padStart(2,'0') + ':' + String(value.getMinutes()).padStart(2,'0');
    }
    const raw = safe(value).trim();
    if (!raw || /à convenir|a convenir/i.test(raw)) return '';
    let match = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
    if (!match) match = raw.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\b/);
    if (match) {
      let hour = Number(match[1]);
      const meridiem = String(match[3] || '').toUpperCase();
      if (meridiem === 'PM' && hour < 12) hour += 12;
      if (meridiem === 'AM' && hour === 12) hour = 0;
      if (hour >= 0 && hour <= 23) return String(hour).padStart(2,'0') + ':' + match[2];
    }
    return '';
  }
  function formatReceiptDateTime(order) {
    if (!order) return '';
    const dateCandidates = [order.wantedDate, order.requestedDate, order.deliveryDate, order.dateSouhaitee, order.wantedDateTime];
    let date = '';
    let dateSource = '';
    for (const candidate of dateCandidates) {
      const formatted = formatReceiptDate(candidate);
      if (formatted) { date = formatted; dateSource = candidate; break; }
    }
    const timeCandidates = [order.time, order.wantedTime, order.requestedTime];
    let time = '';
    for (const candidate of timeCandidates) {
      time = formatReceiptTime(candidate);
      if (time) break;
    }
    if (!time && dateSource) time = formatReceiptTime(dateSource);
    return date ? (time ? date + ' à ' + time : date) : '';
  }
  function rounded(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }
  function drawText(ctx, value, x, y, size, color, weight='400', align='left', family='Arial') {
    ctx.font = `${weight} ${size}px ${family}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(safe(value), x, y);
  }
  function line(ctx, x1, y, x2, color='#eaded9', width=2) {
    ctx.beginPath(); ctx.moveTo(x1,y); ctx.lineTo(x2,y); ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
  }
  function loadImage(url) {
    return new Promise(resolve => {
      if (!url) return resolve(null);
      const image = new Image(); image.crossOrigin = 'anonymous';
      const timer = setTimeout(() => resolve(null), 7000);
      image.onload = () => { clearTimeout(timer); resolve(image); };
      image.onerror = () => { clearTimeout(timer); resolve(null); };
      image.src = url;
    });
  }
  function drawQr(ctx, text, x, y, size) {
    if (!root.MounisQr || typeof root.MounisQr.draw !== 'function') throw new Error('Le module QR est indisponible.');
    root.MounisQr.draw(ctx, 'MOUNIS-ORDER:' + text, x, y, size);
  }
  function crc32(bytes) {
    let crc = -1;
    for (let i=0;i<bytes.length;i++) {
      crc ^= bytes[i];
      for (let j=0;j<8;j++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
    }
    return (crc ^ -1) >>> 0;
  }
  async function addPngDpi(blob, dpi=300) {
    const data = new Uint8Array(await blob.arrayBuffer());
    if (data.length < 33 || data[0] !== 137 || data[1] !== 80 || data[2] !== 78 || data[3] !== 71) return blob;
    const ppm = Math.round(dpi / 0.0254);
    const chunk = new Uint8Array(21), view = new DataView(chunk.buffer);
    view.setUint32(0,9,false); chunk.set([112,72,89,115],4); view.setUint32(8,ppm,false); view.setUint32(12,ppm,false); chunk[16]=1;
    const checksum = crc32(chunk.slice(4,17)); view.setUint32(17,checksum,false);
    const out = new Uint8Array(data.length + chunk.length); out.set(data.slice(0,33),0); out.set(chunk,33); out.set(data.slice(33),54);
    return new Blob([out],{type:'image/png'});
  }
  async function renderOrderReceiptPng(order, branding={}) {
    if (!order || !order.id) throw new Error('La référence de commande est manquante.');
    const logo = await loadImage(branding.logoUrl || '');
    const canvas = document.createElement('canvas'); canvas.width=W; canvas.height=H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,W,H);
    rounded(ctx,55,55,W-110,H-110,24,'#ffffff','#b68d5b');
    rounded(ctx,75,75,W-150,H-150,18,null,'#e7e2df');

    // Brand header
    if (logo) {
      const maxW=500,maxH=220,scale=Math.min(maxW/logo.width,maxH/logo.height);
      ctx.drawImage(logo,110,105,logo.width*scale,logo.height*scale);
    } else {
      drawText(ctx,"Mouni's Touch",125,205,66,'#713c4b','700','left','Georgia');
      drawText(ctx,'PÂTISSERIE • CRÉATIONS GOURMANDES',128,252,22,'#9a7959','700');
    }
    drawText(ctx,'BON DE COMMANDE',W-120,150,42,'#713c4b','700','right','Georgia');
    drawText(ctx,'COPIE CLIENT',W-120,195,19,'#9a7959','700','right');
    line(ctx,110,350,W-110,'#b68d5b',4);

    // Reference and status block
    rounded(ctx,110,390,W-220,150,20,'#ffffff','#e5dfdc');
    drawText(ctx,'RÉFÉRENCE',145,440,19,'#8b7b80','700');
    drawText(ctx,order.id,145,495,36,'#382b31','700');
    const status=order.status||'Nouvelle – En attente de confirmation';
    const statusText=status.toUpperCase();
    rounded(ctx,W-650,422,470,78,18,'#ffffff','#d6bb8d');
    drawText(ctx,statusText,W-415,472,20,'#805d2c','700','center');
    drawText(ctx,'Émis le '+(order.date || new Date().toLocaleString('fr-FR')),W-145,520,17,'#8b7b80','400','right');

    // Customer and delivery details
    drawText(ctx,'INFORMATIONS CLIENT',115,625,25,'#713c4b','700');
    rounded(ctx,110,655,W-220,270,18,'#ffffff','#e5dfdc');
    const mode=String(order.deliveryMode||'').toLowerCase().includes('retrait') || order.deliveryMode==='pickup' ? 'Moi-même' : 'Livraison';
    const leftX=145,rightX=930;
    drawText(ctx,'Nom et prénom',leftX,710,17,'#8b7b80','700');
    drawText(ctx,order.name||'—',leftX,755,25,'#382b31','700');
    drawText(ctx,'Téléphone',rightX,710,17,'#8b7b80','700');
    drawText(ctx,order.phone||'—',rightX,755,25,'#382b31','700');
    drawText(ctx,'Mode de réception',leftX,815,17,'#8b7b80','700');
    drawText(ctx,mode,leftX,858,23,'#382b31','700');
    drawText(ctx,'DATE ET HEURE SOUHAITÉES',rightX,815,17,'#8b7b80','700');
    drawText(ctx,formatReceiptDateTime(order)||'—',rightX,858,23,'#382b31','700');
    if (mode==='Livraison') {
      drawText(ctx,'Adresse',leftX,900,15,'#8b7b80','700');
      drawText(ctx,[order.address].filter(Boolean).join(' · ')||'À préciser',leftX+100,900,18,'#382b31','400');
    }

    // Item table
    drawText(ctx,'DÉTAIL DE LA COMMANDE',115,1010,25,'#713c4b','700');
    const tableX=110, tableY=1045, tableW=W-220;
    rounded(ctx,tableX,tableY,tableW,66,12,'#713c4b',null);
    drawText(ctx,'DÉSIGNATION',145,1088,18,'#ffffff','700');
    drawText(ctx,'QTÉ',1150,1088,18,'#ffffff','700','center');
    drawText(ctx,'PRIX UNIT.',1375,1088,18,'#ffffff','700','right');
    drawText(ctx,'TOTAL',1600,1088,18,'#ffffff','700','right');
    const items=Array.isArray(order.items)?order.items:[];
    const rowArea=780, rowH=Math.min(62,Math.max(38,Math.floor(rowArea/Math.max(1,items.length))));
    let y=tableY+66;
    items.forEach((item,index)=>{
      if (index>17) return;
      const rowTop=y, mid=y+Math.floor(rowH*.64);
      if(index%2===0)ctx.fillStyle='#f7f7f7',ctx.fillRect(tableX,rowTop,tableW,rowH);
      const label=safe(item.name)+(item.variantName?' — '+item.variantName:'')+(item.supplementNames&&item.supplementNames.length?' + '+item.supplementNames.join(', '):'');
      ctx.save();ctx.beginPath();ctx.rect(135,rowTop+4,920,rowH-8);ctx.clip();drawText(ctx,label,145,mid,Math.min(22,rowH*.42),'#382b31','600');ctx.restore();
      drawText(ctx,Number(item.quantity||0),1150,mid,20,'#382b31','700','center');
      drawText(ctx,item.unitPrice===null||item.unitPrice===undefined?'Sur devis':money(item.unitPrice),1375,mid,18,'#5c4b4f','400','right');
      drawText(ctx,item.lineTotal===null||item.lineTotal===undefined?'À confirmer':money(item.lineTotal),1600,mid,19,'#382b31','700','right');
      line(ctx,tableX+20,rowTop+rowH,tableX+tableW-20,'#eaded9',1);
      y+=rowH;
    });
    if(items.length>18) drawText(ctx,`+ ${items.length-18} ligne(s) supplémentaire(s) — détails complets disponibles auprès de la boutique.`,145,y+28,17,'#8b7b80','400');
    if(!items.length) drawText(ctx,'Commande personnalisée — détails à confirmer avec la boutique.',145,y+35,20,'#382b31','400');

    // Notes and totals: keep the amount close to short orders while preserving room for dense carts.
    const totalY=Math.min(1940,Math.max(1370,y+150));
    if(order.notes) {
      drawText(ctx,'REMARQUES',115,totalY-55,18,'#8b7b80','700');
      ctx.save();ctx.beginPath();ctx.rect(115,totalY-38,900,78);ctx.clip();drawText(ctx,order.notes,115,totalY,18,'#382b31','400');ctx.restore();
    }
    rounded(ctx,980,totalY-65,650,270,18,'#ffffff','#e5dfdc');
    drawText(ctx,'Sous-total articles',1020,totalY-15,20,'#8b7b80','400');
    drawText(ctx,money(order.subtotal ?? items.reduce((s,it)=>s+(Number(it.lineTotal)||0),0)),1585,totalY-15,22,'#382b31','700','right');
    drawText(ctx,'Frais de livraison',1020,totalY+45,20,'#8b7b80','400');
    drawText(ctx,order.deliveryFee===null||order.deliveryFee===undefined?'À confirmer':money(order.deliveryFee),1585,totalY+45,22,'#382b31','700','right');
    line(ctx,1015,totalY+73,1590,'#d6c3af',2);
    drawText(ctx,'TOTAL À PAYER',1020,totalY+135,22,'#713c4b','700');
    drawText(ctx,order.total===null||order.total===undefined?'À confirmer':money(order.total),1585,totalY+145,34,'#713c4b','700','right','Georgia');

    // Internal QR for admin only; it contains the order reference only.
    const qrY=Math.min(2125,Math.max(1670,totalY+300));
    drawQr(ctx,order.id,135,qrY,235);
    drawText(ctx,'QR INTERNE — ADMIN',400,qrY+55,19,'#713c4b','700');
    drawText(ctx,'Référence de commande uniquement.',400,qrY+95,17,'#8b7b80','400');
    drawText(ctx,'Ce bon confirme la réception de votre demande.',400,qrY+140,17,'#8b7b80','400');
    const footerY=Math.min(2380,qrY+320);
    line(ctx,110,footerY,W-110,'#b68d5b',3);
    drawText(ctx,'Mouni’s Touch · Merci pour votre confiance',W/2,footerY+40,18,'#8b7b80','600','center','Georgia');

    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Impossible de créer le bon PNG.')),'image/png'));
    return addPngDpi(blob,300);
  }
  async function downloadOrderReceiptPng(order, branding={}) {
    const blob=await renderOrderReceiptPng(order,branding);
    const url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url;a.download=`Bon-commande-${String(order.id||'Mounis-Touch').replace(/[^A-Za-z0-9_-]/g,'-')}.png`;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    return blob;
  }
  root.MounisReceipt={render:renderOrderReceiptPng,download:downloadOrderReceiptPng,formatDateTime:formatReceiptDateTime};
})(window);
