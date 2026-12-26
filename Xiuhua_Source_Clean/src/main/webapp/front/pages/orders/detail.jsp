<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %><%
    // Retired form. Never replay a saved request against the new order API.
    response.setStatus(303);
    response.setHeader("Location", request.getContextPath()+"/front/pages/account/hub.jsp?view=orders");
%>
