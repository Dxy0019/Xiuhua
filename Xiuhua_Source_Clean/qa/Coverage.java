import java.io.File;
import java.util.Set;
import org.jacoco.core.analysis.*;
import org.jacoco.core.tools.ExecFileLoader;

/** Combine actual Tomcat execution with the unit tests from the same Maven build. */
public class Coverage {
    public static void main(String[] args) throws Exception {
        ExecFileLoader input = new ExecFileLoader();
        input.load(new File("target/jacoco.exec"));
        input.load(new File("/tmp/xiuhua-qa.exec"));
        CoverageBuilder builder = new CoverageBuilder();
        new Analyzer(input.getExecutionDataStore(), builder).analyzeAll(new File("target/classes/com"));
        if (!builder.getNoMatchClasses().isEmpty()) throw new IllegalStateException("Class mismatch");
        Set<String> core = Set.of("OrderRules","OrderWorkflow","CheckoutQuote","CartOperationsService",
                "AccountAccessService","DishMediaService","CommerceService","DishEditor");
        int seen=0, hit=0, lines=0;
        for (IClassCoverage type : builder.getClasses()) {
            String name=type.getName().substring(type.getName().lastIndexOf('/')+1);
            if (!core.contains(name)) continue;
            ICounter counter=type.getLineCounter();
            System.out.printf("QA coverage %s %d/%d%n",name,counter.getCoveredCount(),counter.getTotalCount());
            hit+=counter.getCoveredCount();
            lines+=counter.getTotalCount();
            seen++;
        }
        ICounter all=builder.getBundle("xiuhua").getLineCounter();
        System.out.printf("QA combined line coverage %d/%d core %d/%d%n",
                all.getCoveredCount(),all.getTotalCount(),hit,lines);
        if (seen!=core.size() || hit*100<lines*90) throw new IllegalStateException("Core coverage below 90%");
    }
}
