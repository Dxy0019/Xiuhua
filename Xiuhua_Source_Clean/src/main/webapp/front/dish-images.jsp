<%@ page contentType="application/json; charset=UTF-8" import="java.net.URLEncoder,java.util.*" trimDirectiveWhitespaces="true" %>
<%
response.setHeader("Cache-Control", "no-store");
String folder = "/front/assets/dishes/";
Set<String> paths = application.getResourcePaths(folder);
List<String> names = new ArrayList<String>();
if (paths != null) {
    for (String path : paths) {
        String name = path.substring(folder.length());
        if (name.indexOf('/') < 0 && name.matches("(?i).+\\.(webp|jpg|jpeg|png)")) {
            names.add(name);
        }
    }
}
Collections.sort(names);
out.print("[");
for (int i = 0; i < names.size(); i++) {
    if (i > 0) out.print(",");
    out.print("\"" + URLEncoder.encode(names.get(i), "UTF-8").replace("+", "%20") + "\"");
}
out.print("]");
%>
