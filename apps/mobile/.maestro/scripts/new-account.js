// A throwaway test account for this run. Mail goes to Resend's test inbox (delivered+...@resend.dev), which accepts it
// without delivering anything, so the sending domain's reputation is never touched. cleanup.mjs deletes it afterwards.
const tag = Math.random().toString(36).slice(2, 10);
output.email = "delivered+4core-e2e-" + tag + "@resend.dev";
output.password = "e2e-" + tag + "-Pw9";
