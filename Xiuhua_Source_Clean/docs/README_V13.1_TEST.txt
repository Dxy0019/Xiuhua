Xiuhua V13.1 TEST — fixes the payment UI only.
Requires V13 payment backend, SQL migration and compose.yookassa-test.yaml already installed.
Replaces confirm.jsp and adds checkout-v13.1.js (no change to database, original checkout.js, backend or secrets).
Direct Vue button, resume submitted order on reload, query status after return, visible test version.
Use the same PowerShell environment and both Compose files to build and recreate web.
No actual card payment; use test store only. Existing V13 backend is still not suitable for production.
