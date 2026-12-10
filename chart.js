export function mountReportChart(container, initialConfig) {
  let config = initialConfig;
  let split = false;
  const numberFormat = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 0});
  const currencyFormat = new Intl.NumberFormat('ru-RU', {style:'currency',currency:'RUB',minimumFractionDigits:2,maximumFractionDigits:2});
  const compactNumber = new Intl.NumberFormat('ru-RU', {notation:'compact',maximumFractionDigits:1});
  const colors = {Ozon:'var(--chart-1)',Wildberries:'var(--chart-2)','Авито':'var(--chart-3)','Дзен':'var(--chart-4)',UrbanAds:'var(--chart-5)'};
  const el = (tag,text,className) => { const e=document.createElement(tag); if(text!==undefined)e.textContent=text; if(className)e.className=className; return e; };
  function render() {
    const money=config.spec.valueFormat?.style==='currency';
    const valueText=value=>value===null?'нет данных':money?currencyFormat.format(value):numberFormat.format(value);
    const hasBreakdown=!!config.breakdowns?.length;
    const splitView=split&&hasBreakdown;
    const header=el('div',undefined,'chart-header');
    const titles=el('div');titles.append(el('h3',config.title),el('p',config.spec.yLabel,'chart-unit'));header.append(titles);
    if(hasBreakdown){
      const label=el('label','Разбивка','form-label');const select=el('select',undefined,'form-select');select.setAttribute('aria-label','Разбивка графика');
      for(const [value,text] of [['total','Общий итог'],['platform','По площадкам']]){const option=el('option',text);option.value=value;select.append(option);}
      select.value=split?'platform':'total';select.addEventListener('change',()=>{split=select.value==='platform';render();});label.append(select);header.append(label);
    }
    container.replaceChildren(header);
    if(!config.rows.length){container.append(el('p','Выберите площадку, чтобы увидеть график.','chart-empty'));return;}
    const breakdown=config.breakdowns?.[0];
    const series=splitView?[...new Set(breakdown.rows.map(row=>row[1]))]:[config.title];
    const months=config.rows.map(row=>row[0]);
    const values=months.map((month,index)=>splitView?series.map(name=>breakdown.rows.find(row=>row[0]===month&&row[1]===name)?.[2]??null):[config.rows[index][1]]);
    const known=values.flat().filter(v=>v!==null);
    const observedMax=Math.max(1,...known);
    const rough=observedMax/4;const magnitude=10**Math.floor(Math.log10(rough));
    const ratio=rough/magnitude;const baseStep=(ratio<=1?1:ratio<=2?2:ratio<=5?5:10)*magnitude;
    const step=money?baseStep:Math.max(1,baseStep);
    const ceiling=Math.ceil(observedMax/step)*step;
    const layout=el('div',undefined,'chart-layout');
    const axis=el('div',undefined,'chart-axis');axis.setAttribute('aria-hidden','true');
    const scroll=el('div',undefined,'chart-scroll');scroll.setAttribute('aria-label','Помесячный график');
    const columns=el('div',undefined,'chart-columns');columns.style.setProperty('--months',String(months.length));
    const grid=el('div',undefined,'chart-grid');grid.setAttribute('aria-hidden','true');
    for(let value=0;value<=ceiling+step/100;value+=step){
      const position=(1-value/ceiling)*100;
      const tick=el('span',compactNumber.format(value)+(money?' ₽':''),'chart-tick');tick.style.top=position+'%';axis.append(tick);
      const line=el('span',undefined,'chart-gridline');line.style.top=position+'%';grid.append(line);
    }
    columns.append(grid);
    const detail=el('p','Наведите на месяц или выберите столбец для точных значений.','chart-detail');detail.setAttribute('aria-live','polite');
    months.forEach((month,index)=>{
      const column=el('div',undefined,'chart-month');const button=el('button',undefined,'chart-bar');button.type='button';
      const description=month+' · '+values[index].map((value,i)=>(splitView?series[i]+': ':'')+valueText(value)).join('; ');
      button.setAttribute('aria-label',description);button.title=description;
      const bars=el('span',undefined,'chart-bars');bars.setAttribute('aria-hidden','true');
      values[index].forEach((value,i)=>{
        const fill=el('span',undefined,'chart-fill'+(value===null?' chart-missing':value===0?' chart-zero':''));
        fill.style.setProperty('--bar-height',((value??0)/ceiling*100)+'%');
        fill.style.setProperty('--bar-color',splitView?colors[series[i]]||'var(--chart-1)':'var(--chart-1)');bars.append(fill);
      });
      button.append(bars);for(const event of ['click','focus','mouseenter'])button.addEventListener(event,()=>{detail.textContent=description;});
      column.append(button,el('span',month,'chart-label'));columns.append(column);
    });
    scroll.append(columns);layout.append(axis,scroll);container.append(layout);
    if(splitView){const legend=el('div',undefined,'chart-legend');series.forEach(name=>{const item=el('span',undefined,'chart-legend-item');const dot=el('span',undefined,'chart-swatch');dot.style.setProperty('--swatch-color',colors[name]||'var(--chart-1)');item.append(dot,document.createTextNode(name));legend.append(item);});container.append(legend);}
    if(known.length===0)detail.textContent='За выбранный период отчёт отсутствует. Пропуски не приравниваются к нулю.';
    container.append(detail,el('p',config.description,'chart-description'));
  }
  render();
  return {get config(){return config;},set config(value){config=value;render();}};
}
