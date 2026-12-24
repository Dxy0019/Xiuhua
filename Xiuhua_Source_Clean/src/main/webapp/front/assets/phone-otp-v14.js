(function(){
  'use strict';
  const root = new URL('../../../',location.href);
  const $ = id => document.getElementById(id);
  const phone=$('phone'), code=$('code'), send=$('sendCode'), verify=$('verifyCode'), message=$('authMessage');
  let challenge=null, boundPhone='', nextSend=0, busy=false, timer;
  function show(text,ok){ message.textContent=text; message.classList.toggle('ok',!!ok); }
  function refresh(){ const left=Math.max(0,Math.ceil((nextSend-Date.now())/1000)); send.disabled=busy||left>0; verify.disabled=busy||!challenge; send.querySelector('.btn-text').textContent=left?XHLocale.t('重新发送 ','Повтор через ')+left+XHLocale.t(' 秒',' с'):XHLocale.t('获取验证码','Получить код'); }
  async function post(path,data){ const r=await fetch(new URL(path,root),{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(data),cache:'no-store'}); if(!r.ok)throw Error('HTTP '+r.status); const j=await r.json(); if(j.code!==0){const e=Error(j.msg||XHLocale.t('请求失败','Ошибка'));e.code=j.code;throw e;} return j; }
  send.addEventListener('click',async()=>{if(busy||Date.now()<nextSend)return; busy=true;refresh();show('');try{const input=phone.value.trim();const r=await post('phone-test/send',{phone:input});challenge=r.challengeId;boundPhone=input;phone.readOnly=true;code.value='';$('codeBlock').hidden=false;$('testCode').textContent=XHLocale.t('本地模拟验证码: ','Тестовый код: ')+r.testCode;nextSend=Date.now()+r.resendAfter*1000;code.focus();}catch(e){if(e.code===429)nextSend=Date.now()+60000;show(XHLocale.message(e.message));}finally{busy=false;refresh();}});
  $('otpForm').addEventListener('submit',async e=>{e.preventDefault();if(busy||!challenge)return;if(!/^\d{6}$/.test(code.value)){show(XHLocale.t('请输入6位数字','Введите 6 цифр'));return;}busy=true;refresh();try{const r=await post('phone-test/verify',{phone:boundPhone,challengeId:challenge,code:code.value});if(!r.token||!r.userid)throw Error(XHLocale.t('登录响应不完整','Ошибка сессии'));localStorage.setItem('Token',r.token);localStorage.setItem('role','用户');localStorage.setItem('userTable','yonghu');localStorage.setItem('sessionTable','yonghu');localStorage.setItem('adminName',r.account);localStorage.setItem('userid',r.userid);challenge=null;$('testCode').textContent='';show(XHLocale.t('登录成功','Вы вошли'),true);location.replace(new URL('front/index.jsp',root));}catch(e){show(XHLocale.message(e.message));}finally{busy=false;refresh();}});
  timer=setInterval(refresh,500);window.addEventListener('pagehide',()=>clearInterval(timer));refresh();
})();
