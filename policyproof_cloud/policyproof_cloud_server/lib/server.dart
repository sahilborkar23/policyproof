import 'dart:io';

import 'package:serverpod_cloud_storage/serverpod_cloud_storage.dart';

import 'src/cache_busting.dart';
import 'src/generated/serverpod.dart';
import 'src/web/routes/poc_api_routes.dart';
import 'src/web/routes/policyproof_api_routes.dart';

/// The starting point of the Serverpod server.
void run(List<String> args) async {
  final pod = Serverpod(args);

  // Health & stateless rule-engine evaluator routes
  pod.webServer.addRoute(FullHealthApiRoute(), '/api/health');
  pod.webServer.addRoute(EvaluateApiRoute(), '/api/evaluate');

  // Finance Console protected API routes
  pod.webServer.addRoute(FinanceAuthRoute(), '/api/finance/auth');
  pod.webServer.addRoute(FinancePoliciesRoute(), '/api/finance/policies');
  pod.webServer.addRoute(FinancePolicyDetailRoute(), '/api/finance/policies/:id');
  pod.webServer.addRoute(FinancePolicyTestRoute(), '/api/finance/policies/:id/test');
  pod.webServer.addRoute(FinancePolicyPublishRoute(), '/api/finance/policies/:id/publish');

  // Public Employee Claim Checker API routes (no login required)
  pod.webServer.addRoute(PublicPoliciesRoute(), '/api/public/policies');
  pod.webServer.addRoute(PublicPolicyDetailRoute(), '/api/public/policies/:id');
  pod.webServer.addRoute(PublicPolicyCheckRoute(), '/api/public/policies/:id/check');

  // Serve full PolicyProof web app (SPA with fallback to index.html for /finance and /check)
  pod.webServer.addRoute(
    SpaRoute(
      Directory('web/app'),
      fallback: File('web/app/index.html'),
    ),
    '/',
  );

  // Serve static assets under /static if needed.
  pod.webServer.addRoute(
    StaticRoute.withCacheBusting(cacheBustingConfig),
    cacheBustingConfig.mountPrefix,
  );

  // Configure cloud storage.
  pod.addCloudStorage(
    await ServerpodCloudProvider.private(
      fallback: () => DatabaseCloudStorage('private'),
    ),
  );
  pod.addCloudStorage(
    await ServerpodCloudProvider.public(
      fallback: () => DatabaseCloudStorage('public'),
    ),
  );

  // Start the server.
  await pod.start();
}
