import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.util.*;
import java.util.jar.*;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import org.w3c.dom.*;

/** Read only JAR metadata. No application class is loaded. Runs in Java 17 source-file mode. */
public class JarInventory {
    static String clean(String value) {
        return value == null ? "" : value.replaceAll("\\s+", " ").trim();
    }
    static void emit(String... fields) {
        System.out.println(String.join("\t", Arrays.stream(fields).map(JarInventory::clean).toArray(String[]::new)));
    }
    static String digest(Path path) throws Exception {
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        try (InputStream stream = new DigestInputStream(Files.newInputStream(path), sha)) {
            stream.transferTo(OutputStream.nullOutputStream());
        }
        return HexFormat.of().formatHex(sha.digest());
    }
    static Element parse(byte[] xml) throws Exception {
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        factory.setXIncludeAware(false);
        factory.setExpandEntityReferences(false);
        return factory.newDocumentBuilder().parse(new ByteArrayInputStream(xml)).getDocumentElement();
    }
    static List<Element> children(Element parent, String tag) {
        List<Element> matches = new ArrayList<>();
        if (parent == null) return matches;
        for (Node node=parent.getFirstChild(); node!=null; node=node.getNextSibling()) {
            if (node instanceof Element el && (tag == null || tag.equals(el.getNodeName()))) matches.add(el);
        }
        return matches;
    }
    static Element first(Element parent, String tag) {
        return children(parent,tag).stream().findFirst().orElse(null);
    }
    static String value(Element parent, String tag) {
        Element el = first(parent,tag);
        return el == null ? "" : clean(el.getTextContent());
    }
    static void direct(String pom) throws Exception {
        Element root = parse(Base64.getDecoder().decode(pom));
        Map<String,String> vars = new HashMap<>();
        for (Element prop : children(first(root,"properties"),null)) {
            vars.put("$"+"{"+prop.getNodeName()+"}", clean(prop.getTextContent()));
        }
        for (Element dep : children(first(root,"dependencies"),"dependency")) {
            String version=value(dep,"version");
            emit("direct",value(dep,"groupId"),value(dep,"artifactId"),vars.getOrDefault(version,version),value(dep,"scope"));
        }
    }
    static byte[] read(JarFile file, JarEntry entry) throws IOException {
        try (InputStream in=file.getInputStream(entry)) {
            byte[] data=in.readNBytes(1048577);
            if (data.length>1048576) throw new IOException("Oversized metadata");
            return data;
        }
    }
    static void inspect(Path path) throws Exception {
        String filename = path.getFileName().toString();
        try (JarFile jar = new JarFile(path.toFile(),false)) {
            Manifest mf = jar.getManifest();
            Attributes attrs = mf == null ? new Attributes() : mf.getMainAttributes();
            emit("jar",filename,digest(path),attrs.getValue("Implementation-Title"),attrs.getValue("Implementation-Version"),
                attrs.getValue("Bundle-SymbolicName"),attrs.getValue("Bundle-Version"),attrs.getValue("Bundle-License"));
            for (JarEntry entry : Collections.list(jar.entries())) {
                String name=entry.getName();
                if (entry.isDirectory()) continue;
                try {
                    if (name.matches("META-INF/maven/[^/]+/[^/]+/pom\\.properties")) {
                        Properties props=new Properties();
                        props.load(new ByteArrayInputStream(read(jar,entry)));
                        emit("coords",filename,props.getProperty("groupId"),props.getProperty("artifactId"),
                             props.getProperty("version"),name);
                    } else if (name.matches("META-INF/maven/[^/]+/[^/]+/pom\\.xml")) {
                        Element root=parse(read(jar,entry));
                        for (Element licence:children(first(root,"licenses"),"license")) {
                            emit("license",filename,value(licence,"name"),value(licence,"url"),name);
                        }
                    } else if (name.matches("(?i)(?:.*/)?(?:licen[cs]e[s]?|notice|copying|copyright)(?:[._-].*)?")) {
                        String text=new String(read(jar,entry),StandardCharsets.UTF_8);
                        String excerpt=clean(text);
                        emit("notice",filename,name,excerpt.substring(0,Math.min(excerpt.length(),100)));
                    }
                } catch (Exception ex) { emit("error",filename,name,ex.getClass().getSimpleName()); }
            }
        }
    }
    public static void main(String[] args) throws Exception {
        emit("java",System.getProperty("java.runtime.version"),System.getProperty("java.vendor"));
        direct(args[0]);
        try (JarFile jar=new JarFile("/usr/local/tomcat/lib/catalina.jar",false)) {
            Properties info=new Properties();
            info.load(new ByteArrayInputStream(read(jar,jar.getJarEntry("org/apache/catalina/util/ServerInfo.properties"))));
            emit("tomcat",info.getProperty("server.info"),info.getProperty("server.built"));
        }
        Path lib=Path.of("/usr/local/tomcat/webapps/xiuhua/WEB-INF/lib");
        try (var files=Files.list(lib)) {
            for (Path jar:files.filter(p -> p.toString().endsWith(".jar")).sorted().toList()) inspect(jar);
        }
    }
}
