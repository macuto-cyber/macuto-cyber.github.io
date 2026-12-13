/* Animación del DM dibujado del bloque «Paso 1 · Nos escribes» (portada, 30-nov-2026).
   Escribe la conversación de ejemplo globo a globo (con «escribiendo…» antes de cada respuesta de Macuto Music)
   cuando el teléfono entra en pantalla, y la repite tras una pausa mientras siga a la vista.
   13-dic: la conversación va de arriba abajo (scroll suave al último globo), la tarjeta de perfil no se anima.
   Sin JS o con movimiento reducido no hace nada: la conversación se ve entera y quieta. Consume: index.html (bloque .mq-dm). */
(function(){
  var fig=document.querySelector('.mq-dm'); if(!fig) return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  var chat=fig.querySelector('.mq-dm__chat'), tip=fig.querySelector('.mq-dm__tip');
  var items=[].slice.call(chat.children).filter(function(e){ return !e.classList.contains('mq-dm__perfil'); }); chat.appendChild(tip);
  var visible=false, corriendo=false, t;
  function ocultar(){ items.forEach(function(e){ e.classList.add('oc'); }); tip.classList.remove('on'); chat.scrollTop=0; }
  // de arriba abajo, como un DM real: cada globo entra debajo del anterior y, si ya no cabe, el chat sube
  // scroll suave a mano: el smooth nativo se corta cuando cambia el DOM a mitad
  var raf;
  function bajar(){
    cancelAnimationFrame(raf);
    var desde=chat.scrollTop, t0=performance.now();
    (function f(ahora){
      var hasta=chat.scrollHeight-chat.clientHeight, k=Math.min(1,(ahora-t0)/450);
      chat.scrollTop=desde+(hasta-desde)*(1-Math.pow(1-k,3));
      if(k<1) raf=requestAnimationFrame(f);
    })(t0);
  }
  function paso(i){
    if(i>=items.length){ corriendo=false; t=setTimeout(function(){ if(visible) empezar(); },5000); return; }
    var e=items[i], el=e.classList.contains('mq-dm__bu--el'), prev=items[i-1];
    var nuevoTurno=el && !(prev && prev.classList.contains('mq-dm__bu--el'));
    if(nuevoTurno){
      chat.appendChild(tip); tip.classList.add('on'); bajar();
      t=setTimeout(function(){ tip.classList.remove('on'); chat.insertBefore(e,tip); e.classList.remove('oc'); bajar(); t=setTimeout(function(){ paso(i+1); },900); },1300);
    } else {
      chat.insertBefore(e,tip); e.classList.remove('oc'); bajar();
      t=setTimeout(function(){ paso(i+1); }, e.classList.contains('mq-dm__visto')?400:(i===0?700:1000));
    }
  }
  function empezar(){ clearTimeout(t); corriendo=true; ocultar(); t=setTimeout(function(){ paso(0); },500); }
  fig.classList.add('anim'); ocultar();
  new IntersectionObserver(function(es){
    visible=es[0].isIntersecting;
    if(visible && !corriendo) empezar();
  },{threshold:.35}).observe(fig);
})();
