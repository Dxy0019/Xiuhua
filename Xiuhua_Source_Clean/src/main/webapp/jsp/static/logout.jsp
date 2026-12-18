<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
function logout() {
    var table = window.sessionStorage.getItem('accountTableName') === 'yonghu' ? 'yonghu' : 'users';
    $.ajax({
        type: 'POST',
        url: baseUrl + table + '/logout',
        beforeSend: function(xhr) { xhr.setRequestHeader('Token', window.sessionStorage.getItem('token') || ''); },
        complete: function() {
            window.sessionStorage.clear();
            window.location.assign(baseUrl + 'jsp/login.jsp');
        }
    });
}
function toFront() { window.location.assign(baseUrl + 'front/index.jsp'); }
