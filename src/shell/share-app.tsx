import { Button } from "@ui-sdk/react/button";
import { toast } from "@ui-sdk/react/toast";
import { Share2 } from "lucide-react";
import { APP } from "../app";
import { asset } from "../lib/asset";
import { share } from "../lib/share";

export function ShareApp() {
  async function shareApp() {
    try {
      const result = await share(APP.name, new URL(asset(""), window.location.href).href);
      if (result === "copied") toast.success("Link copied.");
    } catch {
      toast.error("The app could not be shared.");
    }
  }
  return (
    <Button onClick={() => void shareApp()}>
      <Share2 aria-hidden="true" />
      Share the app
    </Button>
  );
}
