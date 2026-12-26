<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %><%
    // Preserve bookmarked order searches without forwarding a legacy POST.
    String target = request.getContextPath() + "/index.jsp?section=orders";
    for (String key : new String[]{"orderStatus","focus"}) {
        String value = request.getParameter(key);
        if (value != null && !value.isEmpty() && value.length() <= 120)
            target += "&" + key + "=" + java.net.URLEncoder.encode(value, "UTF-8");
    }
    response.setStatus(303);
    response.setHeader("Location", target);
%>
