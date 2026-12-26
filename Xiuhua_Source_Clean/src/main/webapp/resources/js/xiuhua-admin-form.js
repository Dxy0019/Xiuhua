(function () {
  'use strict';
  const form=document.getElementById('addOrUpdateForm');
  const submit=document.getElementById('submitBtn');
  const status=document.getElementById('formStatus');
  const username=form.elements.username;
  const token=sessionStorage.getItem('token');
  const root=new URL(document.body.dataset.context,location.origin);
  const t=(zh,ru)=>XHLocale.t(zh,ru);
  if (XHLocale.lang==='ru') {
    for(const node of document.querySelectorAll('[data-ru]'))node.textContent=node.dataset.ru;
  }
  if(window.self!==window.top)document.querySelector('header').hidden=true;

  function signIn() {
    if(sessionStorage.getItem('accountTableName')==='users' && sessionStorage.getItem('token')===token){
      for(const key of ['token','accountTableName','username','role'])sessionStorage.removeItem(key);
    }
    location.replace(new URL('jsp/login.jsp',root).href);
  }
  if(!token || sessionStorage.getItem('accountTableName')!=='users') {
    signIn();
    return;
  }
  async function request(path,data) {
    const options={cache:'no-store',redirect:'error',headers:{Accept:'application/json',Token:token}};
    if(data){
      options.method='POST';
      options.headers['Content-Type']='application/json';
      options.body=JSON.stringify(data);
    }
    const response=await fetch(new URL('users/'+path,root),options);
    const result=await response.json();
    if(response.status===401 || result.code===401 || sessionStorage.getItem('token')!==token){
      signIn();
      return;
    }
    if(!response.ok || result.code!==0){
      const messages={
        '用户名已存在。':t('用户名已存在。','Это имя пользователя уже занято.'),
        '原密码不正确':t('原密码不正确','Неверный текущий пароль.'),
        '新密码需要8–72个字符':t('新密码需要8–72个字符','Новый пароль должен содержать от 8 до 72 символов.')
      };
      throw new Error(messages[result.msg] || t('无法保存，请稍后重试。','Не удалось сохранить изменения. Повторите попытку.'));
    }
    return result;
  }

  let userId;
  async function init(){
    if(username){
      const result=await request('session');
      if(!result || !result.data || !result.data.id)throw new Error();
      userId=result.data.id;
      username.value=result.data.username || '';
      username.disabled=false;
    }
    submit.disabled=false;
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(submit.disabled)return;
    status.textContent='';
    if(username && !username.value.trim()){
      status.textContent=t('请输入用户名。','Введите имя пользователя.');
      return;
    }
    if(!username && form.elements.newPassword.value!==form.elements.confirmPassword.value){
      status.textContent=t('两次输入的新密码不一致。','Пароли не совпадают.');
      return;
    }
    submit.disabled=true;
    try {
      const result=username ? await request('update',{id:userId,username:username.value.trim()})
        : await request('changePassword',{currentPassword:form.elements.oldPassword.value,newPassword:form.elements.newPassword.value});
      if(!result)return;
      form.reset();
      window.alert(t('修改成功，请重新登录。','Изменения сохранены. Войдите снова.'));
      signIn();
    } catch (error) {
      status.textContent=error.message && /[а-яё一-龥]/i.test(error.message) ? error.message :
        t('网络错误，请稍后重试。','Ошибка сети. Повторите попытку.');
      submit.disabled=false;
    }
  });
  init().catch(()=>{
    status.textContent=t('无法读取个人信息，请刷新页面。','Не удалось загрузить профиль. Обновите страницу.');
  });
}());
