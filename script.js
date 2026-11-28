const expressionView=document.querySelector("#expression");
const resultView=document.querySelector("#result");
const statusView=document.querySelector("#status");
const historyList=document.querySelector("#historyList");
const keypad=document.querySelector("#keypad");
let expression="";
let angleMode="DEG";
let justEvaluated=false;
let history=JSON.parse(localStorage.getItem("calc-history")||"[]");

const symbols={"×":"*","÷":"/","−":"-"};
const format=value=>{
  if(!Number.isFinite(value))throw new Error("Результат не определён");
  if(Math.abs(value)<1e-12)return "0";
  return Number(value.toPrecision(12)).toLocaleString("ru-RU",{maximumFractionDigits:10,useGrouping:false});
};
const tokenize=input=>{
  const tokens=[];
  const pattern=/\s*(?:(\d+(?:\.\d*)?|\.\d+)|([a-zA-Z]+)|([πe])|(\^2|[+\-*/^()%]))/gy;
  let index=0;
  while(index<input.length){
    pattern.lastIndex=index;
    const match=pattern.exec(input);
    if(!match)throw new Error("Проверь выражение");
    index=pattern.lastIndex;
    if(match[1])tokens.push({type:"number",value:Number(match[1])});
    else if(match[2])tokens.push({type:"name",value:match[2].toLowerCase()});
    else if(match[3])tokens.push({type:"constant",value:match[3]});
    else if(match[4])tokens.push({type:"symbol",value:match[4]});
  }
  return tokens;
};
function calculate(source){
  const tokens=tokenize(source.replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-"));
  let position=0;
  const peek=()=>tokens[position];
  const take=()=>tokens[position++];
  const expect=value=>{const token=take();if(!token||token.value!==value)throw new Error("Не хватает скобки");};
  const trig=value=>angleMode==="DEG"?value*Math.PI/180:value;
  const functions={
    sin:x=>Math.sin(trig(x)),
    cos:x=>Math.cos(trig(x)),
    tan:x=>{const v=Math.cos(trig(x));if(Math.abs(v)<1e-12)throw new Error("Тангенс не определён");return Math.tan(trig(x));},
    sqrt:x=>{if(x<0)throw new Error("Корень из отрицательного числа");return Math.sqrt(x);},
    log:x=>{if(x<=0)throw new Error("Логарифм определён только для x > 0");return Math.log10(x);},
    ln:x=>{if(x<=0)throw new Error("Логарифм определён только для x > 0");return Math.log(x);}
  };
  function primary(){
    const token=take();
    if(!token)throw new Error("Пустое выражение");
    if(token.type==="number")return token.value;
    if(token.type==="constant")return token.value==="π"?Math.PI:Math.E;
    if(token.value==="+"||token.value==="-")return (token.value==="-"?-1:1)*primary();
    if(token.value==="("){const value=additive();expect(")");return value;}
    if(token.type==="name"&&functions[token.value]){
      expect("(");const value=additive();expect(")");return functions[token.value](value);
    }
    throw new Error("Неожиданный символ");
  }
  function power(){
    let value=primary();
    if(peek()?.value==="^"){take();value=value**unary();}
    return value;
  }
  function unary(){
    if(peek()?.value==="+"){take();return unary();}
    if(peek()?.value==="-"){take();return -unary();}
    return power();
  }
  function multiplicative(){
    let value=unary();
    while(["*","/","%"].includes(peek()?.value)){
      const operator=take().value;const right=unary();
      if(operator==="/"&&right===0)throw new Error("На ноль делить нельзя");
      value=operator==="*"?value*right:operator==="/"?value/right:value/100;
    }
    return value;
  }
  function additive(){
    let value=multiplicative();
    while(["+","-"].includes(peek()?.value)){
      const operator=take().value;const right=multiplicative();
      value=operator==="+"?value+right:value-right;
    }
    return value;
  }
  const answer=additive();
  if(position!==tokens.length)throw new Error("Проверь скобки и операторы");
  return answer;
}
function render(){
  expressionView.textContent=expression||"0";
  try{
    if(!expression){resultView.textContent="0";statusView.textContent="Введите выражение";return;}
    const value=calculate(expression);
    resultView.textContent=format(value);
    statusView.textContent="Предварительный результат";
  }catch(error){resultView.textContent="—";statusView.textContent=error.message;}
}
function append(value){
  if(justEvaluated&&!/[+−×÷^%]/.test(value))expression="";
  justEvaluated=false;
  if(value==="^2")expression+="^2";
  else expression+=value;
  render();
}
function solve(){
  if(!expression)return;
  try{
    const answer=calculate(expression);
    const result=format(answer);
    history.unshift({expression,result,created:Date.now()});
    history=history.slice(0,30);
    localStorage.setItem("calc-history",JSON.stringify(history));
    expression=result.replace(",",".");
    justEvaluated=true;
    render();renderHistory();
    statusView.textContent="Вычисление выполнено";
  }catch(error){statusView.textContent=error.message;resultView.textContent="Ошибка";}
}
function renderHistory(){
  if(!history.length){historyList.innerHTML='<div class="empty-state"><span class="empty-icon">↗</span><p>Здесь появятся<br>твои вычисления</p></div>';return;}
  historyList.replaceChildren();
  history.forEach(item=>{
    const row=document.createElement("button");
    row.className="history-item";row.type="button";row.style.width="100%";row.style.textAlign="left";row.style.background="transparent";row.style.borderTop="0";row.style.borderLeft="0";row.style.borderRight="0";
    const expr=document.createElement("div");expr.className="history-expression";expr.textContent=item.expression;
    const result=document.createElement("div");result.className="history-result";result.textContent="= "+item.result;
    row.append(expr,result);row.addEventListener("click",()=>{expression=item.expression;justEvaluated=false;render();});historyList.append(row);
  });
}
keypad.addEventListener("click",event=>{
  const button=event.target.closest("button");if(!button)return;
  if(button.dataset.action==="clear"){expression="";justEvaluated=false;render();return;}
  if(button.dataset.action==="delete"){expression=expression.slice(0,-1);justEvaluated=false;render();return;}
  if(button.dataset.action==="equals"){solve();return;}
  append(button.dataset.value);
});
document.addEventListener("keydown",event=>{
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  if(/^[0-9.]$/.test(event.key)){append(event.key);return;}
  const mapped={"+":"+","-":"−","*":"×","/":"÷","^":"^","(":"(",")":")","%":"%"};
  if(mapped[event.key]){event.preventDefault();append(mapped[event.key]);return;}
  if(event.key==="Enter"||event.key==="="){event.preventDefault();solve();return;}
  if(event.key==="Backspace"){event.preventDefault();expression=expression.slice(0,-1);render();return;}
  if(event.key==="Escape"){expression="";render();}
});
document.querySelectorAll("[data-angle]").forEach(button=>button.addEventListener("click",()=>{
  angleMode=button.dataset.angle;
  document.querySelectorAll("[data-angle]").forEach(item=>item.classList.toggle("active",item===button));
  render();
}));
document.querySelector("#clearHistory").addEventListener("click",()=>{history=[];localStorage.removeItem("calc-history");renderHistory();});
document.querySelector("#themeToggle").addEventListener("click",()=>document.body.classList.toggle("light"));
render();renderHistory();
