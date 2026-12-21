import icons from './icons.json';

const V = '5.24.1';
/**
 * The page inside the map view. It receives a full description of what to draw and sends back taps.
 * MapLibre with OpenStreetMap data is the default; a Google Maps key switches the provider, as on the web.
 */
export function mapHtml(o: { center: [number, number]; zoom: number; lang: string; googleKey: string | null }) {
  const google = !!o.googleKey;
  // "<" is escaped so no value can close the script element.
  const config = JSON.stringify({ ...o, icons }).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="${o.lang === 'en' ? 'en' : 'mk'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
${google ? '' : `<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@${V}/dist/maplibre-gl.css" integrity="sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK" crossorigin>
<script src="https://unpkg.com/maplibre-gl@${V}/dist/maplibre-gl.js" integrity="sha384-nXMl9YiLoSG5KBPTFgvxVuIqQQcqIvo0bFrvoEaGJC6r7IibIzF1S36Zbf/sKBtL" crossorigin></script>`}
<style>
html,body,#map{margin:0;height:100%;background:#e6eef7;overflow:hidden;font-family:system-ui,sans-serif;-webkit-user-select:none;user-select:none}
.mk{display:grid;place-items:center;border:0;padding:0;background:none;color:#fff}
.mk svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.pin{width:34px;height:34px;border-radius:12px;border:2px solid #fff;background:var(--c);box-shadow:0 3px 10px rgba(7,26,54,.35)}
.child{width:52px;height:52px;z-index:5}
.dot{width:40px;height:40px;border-radius:50%;border:3px solid #fff;background:#1b63ee;box-shadow:0 4px 14px rgba(7,26,54,.45);display:grid;place-items:center;z-index:1}
.sim .dot{border-style:dashed;background:#0d2850}
.child::before{content:'';position:absolute;inset:0;border-radius:50%;background:#1b63ee;opacity:.3;animation:ping 1.8s ease-out infinite}
.cone{position:absolute;inset:-9px}.cone::before{content:'';position:absolute;left:50%;top:-1px;margin-left:-8px;border:8px solid transparent;border-bottom:12px solid #1b63ee;border-top:0}
@keyframes ping{to{transform:scale(1.7);opacity:0}}
@media (prefers-reduced-motion:reduce){.child::before{animation:none}}
</style></head><body><div id="map"></div><script>
(function(){
var C=${config};
var post=function(m){var s=JSON.stringify(m);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else parent.postMessage(s,window.origin)};
var P=null,queue=[],marks={},shapes={};
function element(m){
  var e=document.createElement('button');e.type='button';
  e.onclick=function(ev){ev.stopPropagation();post({type:'marker',id:m.id})};return e}
function paint(e,m){
  e.classList.add('mk',m.kind==='child'?'child':'pin');e.classList.toggle('sim',!!m.simulated);
  e.setAttribute('aria-label',m.label||'');if(m.color)e.style.setProperty('--c',m.color);
  var key=m.kind+(m.zoneType||'');
  if(e.dataset.key!==key){e.dataset.key=key;
    var svg='<svg viewBox="0 0 24 24" width="'+(m.kind==='child'?21:17)+'" height="'+(m.kind==='child'?21:17)+'">'+(C.icons[m.zoneType||m.kind]||C.icons.OTHER)+'</svg>';
    e.innerHTML=m.kind==='child'?'<span class="cone"></span><span class="dot">'+svg+'</span>':svg}
  if(m.kind==='child'){var c=e.querySelector('.cone');c.style.display=m.heading==null?'none':'';c.style.transform='rotate('+(m.heading||0)+'deg)'}}
function move(k,at,glide){
  cancelAnimationFrame(k.raf);var from=k.at,t0=performance.now();
  if(!glide||Math.hypot(from[0]-at[0],from[1]-at[1])>0.0012){k.at=at;return P.marker(k,at)}
  (function step(now){var n=Math.min(1,Math.max(0,(now-t0)/260));k.at=n===1?at:[from[0]+(at[0]-from[0])*n,from[1]+(at[1]-from[1])*n];P.marker(k,k.at);if(n<1)k.raf=requestAnimationFrame(step)})(t0)}
function draw(d){
  var seen={};
  d.markers.forEach(function(m){seen[m.id]=1;var k=marks[m.id];
    if(!k){k=marks[m.id]={el:element(m),at:m.at,raf:0};paint(k.el,m);P.marker(k,m.at)}
    else{paint(k.el,m);if(k.at[0]!==m.at[0]||k.at[1]!==m.at[1])move(k,m.at,m.kind==='child')}});
  Object.keys(marks).forEach(function(id){if(!seen[id]){cancelAnimationFrame(marks[id].raf);P.drop(marks[id]);delete marks[id]}});
  var want={};
  d.circles.forEach(function(c){want[c.id]=1;var k=JSON.stringify(c);if(shapes[c.id]!==k){P.area(c);shapes[c.id]=k}});
  d.lines.forEach(function(l){if(l.coords.length<2)return;want[l.id]=1;var k=l.coords.length+'|'+l.coords[0]+'|'+l.coords[l.coords.length-1];if(shapes[l.id]!==k){P.line(l);shapes[l.id]=k}});
  Object.keys(shapes).forEach(function(id){if(!want[id]){P.erase(id);delete shapes[id]}})}
window.receive=function(m){if(!P)return queue.push(m);
  if(m.type==='draw')draw(m);else if(m.type==='fit')P.fit(m.points);else if(m.type==='fly')P.fly(m.center,m.zoom);else if(m.type==='pan')P.pan(m.center)};
addEventListener('message',function(e){if(e.source===parent&&e.source!==window&&typeof e.data==='string'){try{window.receive(JSON.parse(e.data))}catch(x){}}});
function ready(p){P=p;post({type:'ready'});queue.splice(0).forEach(window.receive)}
function failed(){if(!P)post({type:'failed'})}
setTimeout(failed,25000);
${google ? googleJs : maplibreJs}
})();
</script></body></html>`;
}

const maplibreJs = `
if(!window.maplibregl)return failed();
var map;try{map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/bright',center:C.center,zoom:C.zoom,attributionControl:{compact:true},dragRotate:false,pitchWithRotate:false})}catch(e){return failed()}
map.touchZoomRotate.disableRotation();
map.on('click',function(e){var p=e.lngLat.wrap();post({type:'click',at:[p.lng,p.lat]})});
map.on('dragstart',function(){post({type:'drag'})});
map.once('load',function(){
  map.getStyle().layers.forEach(function(l){if(l.type==='symbol'&&JSON.stringify((l.layout||{})['text-field']||'').indexOf('name')>-1)map.setLayoutProperty(l.id,'text-field',['coalesce',['get','name:'+C.lang],['get','name']])});
  var first=(map.getStyle().layers.find(function(l){return l.type==='symbol'})||{}).id;
  function put(id,g,add){var d={type:'Feature',properties:{},geometry:g},s=map.getSource(id);if(s)s.setData(d);else{map.addSource(id,{type:'geojson',data:d});add()}}
  ready({
    marker:function(k,at){if(!k.m)k.m=new maplibregl.Marker({element:k.el}).setLngLat(at).addTo(map);else k.m.setLngLat(at)},
    drop:function(k){k.m&&k.m.remove()},
    line:function(l){put(l.id,{type:'LineString',coordinates:l.coords},function(){map.addLayer({id:l.id,type:'line',source:l.id,layout:{'line-cap':'round','line-join':'round'},paint:Object.assign({'line-color':l.color,'line-width':l.width,'line-opacity':l.opacity==null?1:l.opacity},l.dash?{'line-dasharray':[0.2,1.9]}:{})},first)})},
    area:function(c){put(c.id,{type:'Polygon',coordinates:[c.ring]},function(){map.addLayer({id:c.id,type:'fill',source:c.id},first);map.addLayer({id:c.id+'~edge',type:'line',source:c.id},first)});
      map.setPaintProperty(c.id,'fill-color',c.color);map.setPaintProperty(c.id,'fill-opacity',0.16);map.setPaintProperty(c.id+'~edge','line-color',c.color);map.setPaintProperty(c.id+'~edge','line-width',2)},
    erase:function(id){[id,id+'~edge'].forEach(function(l){if(map.getLayer(l))map.removeLayer(l)});if(map.getSource(id))map.removeSource(id)},
    fit:function(p){var b=new maplibregl.LngLatBounds();p.forEach(function(x){b.extend(x)});map.fitBounds(b,{padding:Math.min(56,innerHeight/5),maxZoom:17,duration:700})},
    fly:function(c,z){map.flyTo({center:c,zoom:z||16,duration:1200})},
    pan:function(c){map.easeTo({center:c,duration:500})}})});
`;

const googleJs = `
window.gm_authFailure=function(){post({type:'failed'})};
window.startMap=function(){
  var g=google.maps,ll=function(p){return{lng:p[0],lat:p[1]}},drawn={};
  var map=new g.Map(document.getElementById('map'),{center:ll(C.center),zoom:C.zoom,disableDefaultUI:true,gestureHandling:'greedy',clickableIcons:false});
  map.addListener('click',function(e){post({type:'click',at:[e.latLng.lng(),e.latLng.lat()]})});
  map.addListener('dragstart',function(){post({type:'drag'})});
  function Html(k){this.k=k;this.setMap(map)}
  Html.prototype=Object.create(g.OverlayView.prototype);
  Html.prototype.onAdd=function(){this.k.el.style.position='absolute';this.getPanes().overlayMouseTarget.appendChild(this.k.el);g.OverlayView.preventMapHitsFrom(this.k.el)};
  Html.prototype.draw=function(){var r=this.getProjection(),p=r&&r.fromLatLngToDivPixel(new g.LatLng(ll(this.k.at)));if(p)this.k.el.style.transform='translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%)'};
  Html.prototype.onRemove=function(){this.k.el.remove()};
  g.event.addListenerOnce(map,'idle',function(){ready({
    marker:function(k,at){k.at=at;if(!k.m)k.m=new Html(k);else k.m.draw()},
    drop:function(k){k.m&&k.m.setMap(null)},
    line:function(l){var o=l.opacity==null?1:l.opacity,v={path:l.coords.map(ll),strokeColor:l.color,strokeWeight:l.width,strokeOpacity:l.dash?0:o,clickable:false,icons:l.dash?[{icon:{path:g.SymbolPath.CIRCLE,scale:l.width/2,fillColor:l.color,fillOpacity:o,strokeWeight:0},repeat:l.width*2+'px'}]:[]};
      if(drawn[l.id])drawn[l.id].setOptions(v);else{v.map=map;drawn[l.id]=new g.Polyline(v)}},
    area:function(c){var v={paths:c.ring.map(ll),fillColor:c.color,fillOpacity:.16,strokeColor:c.color,strokeWeight:2,clickable:false};if(drawn[c.id])drawn[c.id].setOptions(v);else{v.map=map;drawn[c.id]=new g.Polygon(v)}},
    erase:function(id){drawn[id]&&drawn[id].setMap(null);delete drawn[id]},
    fit:function(p){var b=new g.LatLngBounds();p.forEach(function(x){b.extend(ll(x))});map.fitBounds(b,56)},
    fly:function(c,z){map.setZoom(z||16);map.panTo(ll(c))},
    pan:function(c){map.panTo(ll(c))}})})};
var s=document.createElement('script');s.onerror=failed;
s.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(C.googleKey)+'&language='+C.lang+'&loading=async&callback=startMap';document.head.appendChild(s);
`;
