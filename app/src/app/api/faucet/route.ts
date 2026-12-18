/** More test money for a signed-in person's account: a little, once a day. Testnet only. */
import { deployment } from "@/server/context";
import { giveTestMoney, mayGetTestMoney, passkeysAvailable, returnTestMoneySlot } from "@/server/accounts";
import { refuseForeignRequest } from "@/server/guard";
import { passkeyAccount } from "@/server/owner";
import { toStroops } from "@arche/core";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request): Promise<Response> {
  const foreign = refuseForeignRequest(request);
  if (foreign) return fail(foreign, 403);
  const current = deployment();
  const person = passkeyAccount(request);
  if (!current || !person || !passkeysAvailable(current)) return fail("Sign in to your account first", 401);
  // Taking the slot first means asking twice at once cannot get it twice.
  if (!mayGetTestMoney(person.id)) return fail("You already got test money today. Try again tomorrow.", 429);

  try {
    const given = await giveTestMoney(current, person.id);
    if (given === undefined) {
      returnTestMoneySlot(person.id);
      return fail("Test money is all given out for today. Try again tomorrow.", 503);
    }
    return Response.json({ amount: Number(given) / Number(toStroops("1")) });
  } catch (error) {
    returnTestMoneySlot(person.id);
    console.error(error);
    return fail("Something went wrong talking to testnet. Try again.", 502);
  }
}
