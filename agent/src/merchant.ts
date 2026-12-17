/** Our own paid test endpoints. They stand in for services an agent would buy from. */
import express from "express";
import { HTTPFacilitatorClient } from "@x402/core/server";
import type { FacilitatorClient } from "@x402/core/server";
import { paymentMiddleware, x402ResourceServer } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import { X402_NETWORK } from "@arche/core";

/** A third-party facilitator reached over HTTP. */
export function hostedFacilitator(url: string, apiKey?: string): FacilitatorClient {
  if (!apiKey) return new HTTPFacilitatorClient({ url });
  const headers = { Authorization: `Bearer ${apiKey}` };
  return new HTTPFacilitatorClient({
    url,
    createAuthHeaders: () => Promise.resolve({ verify: headers, settle: headers, supported: headers }),
  });
}

export interface PaidRoute {
  path: string;
  /** In USDC, e.g. "$0.10". */
  price: string;
  description: string;
  body: () => unknown;
  /** Set when this route is paid to someone other than the merchant. */
  payTo?: string;
}

export function createMerchant(payTo: string, facilitator: FacilitatorClient, routes: PaidRoute[]): express.Express {
  const resourceServer = new x402ResourceServer(facilitator).register(X402_NETWORK, new ExactStellarScheme());

  const app = express();
  app.use(
    paymentMiddleware(
      Object.fromEntries(
        routes.map((route) => [
          `GET ${route.path}`,
          {
            accepts: { scheme: "exact", price: route.price, network: X402_NETWORK, payTo: route.payTo ?? payTo },
            description: route.description,
          },
        ]),
      ),
      resourceServer,
    ),
  );
  for (const route of routes) {
    app.get(route.path, (_request, response) => {
      response.json(route.body());
    });
  }
  return app;
}
