-- E99 prelaunch: the installation-claim activation RPC is called only with the
-- service role (src/lib/github-installation-claims.ts). Close the public REST
-- path for anon and authenticated, matching the other security definer functions.
revoke execute on function public.agentproof_activate_github_installation_claim(text, timestamptz, text, text, timestamptz, timestamptz) from anon, authenticated;
grant execute on function public.agentproof_activate_github_installation_claim(text, timestamptz, text, text, timestamptz, timestamptz) to service_role;
