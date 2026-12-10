/* Source recipes retain their original quantities. Never convert rounded display values. */
const Measures = (() => {
  const number = n => Number(n.toFixed(2)).toString();
  function convert(text, system) {
    return text.replace(/(\d+(?:\.\d+)?)(?:\s*[––-]\s*(\d+(?:\.\d+)?))?\s*(kg|g|ml|mL|litres?|liters?|cups?|tbsp|tsp|oz|lb|fl oz|mm|°C|°F)\b/g, (match, a, b, unit) => {
      let factor = 1, label = unit, offset = 0;
      const metric = system === 'metric';
      const mass = {kg:1000,g:1,oz:28.349523125,lb:453.59237};
      const volume = {ml:1,mL:1,litre:1000,litres:1000,liter:1000,liters:1000,cup:240,cups:240,tbsp:15,tsp:5,'fl oz':29.5735295625};
      if (unit in mass) {factor=mass[unit]/(metric?1:28.349523125);label=metric?'g':'oz';}
      else if(unit in volume) {factor=volume[unit]/(metric?1:29.5735295625);label=metric?'ml':'fl oz';}
      else if(unit==='°C'&&!metric){factor=9/5;offset=32;label='°F';}
      else if(unit==='°F'&&metric){factor=5/9;offset=-32*5/9;label='°C';}
      else if(unit==='mm'&&!metric){factor=1/25.4;label='in';}
      const fmt = v => label.startsWith('°') ? Math.round(Number(v)*factor+offset).toString() : number(Number(v)*factor+offset);
      return `${fmt(a)}${b?'–'+fmt(b):''} ${label}`;
    });
  }
  function scale(text, ratio) {
    return text.replace(/^(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?/, (_, a, b) => number(Number(a)*ratio)+(b?'–'+number(Number(b)*ratio):''));
  }
  return {convert, scale};
})();
if(typeof module!=='undefined')module.exports=Measures;
