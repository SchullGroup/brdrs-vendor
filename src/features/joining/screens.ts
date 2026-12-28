import type { Screen } from "@/kit/Screens";

const list = (group: string, base: string, rows: [string, string][]): Screen[] => rows.map(([name, tail]) => ({ group, name, path: `${base}${tail}` }));

export const screens: Screen[] = [
  ...list("Joining: the way in", "/join", [["First visit", "?show=new"], ["Pick up where you left off", "?show=resume"], ["A country we don't cover yet", "?show=elsewhere"]]),
  ...list("Joining: the application", "/join/apply", [
    ["Your business", "?step=business&show=sample"], ["You", "?step=you&show=sample"], ["Getting paid: bank account", "?step=payouts&show=sample"], ["Getting paid: mobile money", "?step=payouts&show=mobile"],
    ["Getting paid: payment partner", "?step=payouts&show=partner"], ["Payment partner needs more", "?step=payouts&show=partner-more"], ["Payment partner finished", "?step=payouts&show=partner-done"],
    ["Documents: none yet", "?step=documents&show=sample"], ["Documents: uploading", "?step=documents&show=uploading"], ["Documents: blurry and wrong one", "?step=documents&show=problems"], ["Documents: wrong file type, too big", "?step=documents&show=type"], ["Documents: all readable", "?step=documents&show=ready"],
    ["The agreement", "?step=agreement&show=ready"], ["Check and send: something missing", "?step=review&show=problems"], ["Check and send: ready", "?step=review&show=complete"],
  ]),
  ...list("Joining: the application", "/join/sent", [["Sent", ""]]),
  ...list("After sending", "/status", [
    ["Under review", "?show=under-review"], ["Under review again, after a fix", "?show=resent"], ["Action needed", "?show=action-needed"], ["Approved: you're live", "?show=approved"], ["Everything in order", "?show=live"],
    ["Not approved", "?show=not-approved"], ["Write an appeal", "?show=appeal"], ["Appeal sent", "?show=appeal-sent"], ["Appeal decided: yes", "?show=appeal-approved"], ["Appeal decided: no", "?show=appeal-declined"],
    ["Account paused", "?show=paused"], ["Paused, fix sent", "?show=paused-sent"], ["Open again", "?show=reinstated"], ["Payout details rejected", "?show=payout-rejected"], ["New payout details being checked", "?show=payout-checking"], ["Payment partner has a question", "?show=partner-more"], ["The banner for each state", "/banners"],
  ]),
  ...list("Bringing many listings at once", "/join/import", [["Template and file", ""], ["Wrong kind of file", "?show=wrong-file"], ["Empty file", "?show=empty"], ["Match the columns", "?step=match"], ["Rows with problems", "?step=check"], ["Import finished", "?step=done"], ["Ask us to do it", "?step=help"], ["Asked us to do it", "?step=help&show=sent"]]),
  ...list("Several businesses", "/businesses", [
    ["All together: today", ""], ["All together: bookings", "?view=bookings"], ["All together: earnings", "?view=earnings"], ["All together: payouts", "?view=payouts"], ["Statements, one each", "?view=statements"], ["Only one business", "?show=one"],
    ["Add another business", "/new"], ["One business", "/manage?id=v-2"], ["A business that isn't there", "/manage?id=none"], ["People and access", "/team"], ["Not the owner", "/team?show=not-owner"],
    ["Transfer", "/transfer?id=v-2"], ["Transfer: waiting", "/transfer?id=v-2&show=waiting"], ["Transfer: accepted", "/transfer?show=accepted"], ["Transfer: turned down", "/transfer?show=declined"], ["Transfer: offered to you", "/transfer?show=offered"],
    ["Remove: not yet", "/remove?id=v-2"], ["Remove: confirm", "/remove?id=v-2&show=ready"], ["Removed", "/remove?show=removed"],
  ]),
  ...list("Claim your listing", "/join/claim", [["Search the list", ""], ["Search results", "?q=lagos"], ["Not on the list", "?q=blue%20door"], ["Is this yours?", "?id=cl-1"], ["Prove it", "?id=cl-1&step=prove"], ["Being checked", "?id=cl-1&show=waiting"], ["Claim approved", "?id=cl-1&show=approved"], ["Claim declined", "?id=cl-1&show=declined"], ["Already claimed by someone else", "?id=cl-3"], ["Asked us to look into it", "?id=cl-3&show=taken-sent"]]),
];
