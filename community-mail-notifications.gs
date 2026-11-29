// Zaregoto community email notifications. No images or personal post contents.
const URL = 'https://uwmrcmbuyujzckonmgbc.supabase.co/rest/v1/rpc/community_mail_counts';
const PUBLIC_KEY = 'sb_publishable_bxQsz7jVbNBNJ3daosSLAg_un3XWfMM';
const ADMIN_URL = 'https://zaregoto-novel.github.io/moderation-v8.html';
function readCounts_(cursor) {
 const token=PropertiesService.getScriptProperties().getProperty('NOTIFICATION_TOKEN');
 if(!token || !/^[0-9a-f]{64}$/.test(token)) throw Error('NOTIFICATION_TOKENをスクリプト プロパティに登録してください。');
 const res=UrlFetchApp.fetch(URL,{method:'post',contentType:'application/json',headers:{apikey:PUBLIC_KEY},payload:JSON.stringify({p_token:token,p_after:cursor}),muteHttpExceptions:true});
 if(res.getResponseCode()!==200) throw Error('通知API接続失敗 HTTP '+res.getResponseCode());
 const d=JSON.parse(res.getContentText());
 if(typeof d.cursor!=='string'||!/^\d+$/.test(d.cursor)||!['review','talk','chat','art','approval','quarantine','art_pending'].every(k=>Number.isSafeInteger(d[k])&&d[k]>=0))throw Error('通知API応答異常');
 return d;
}
function recipient_() {
 const email=PropertiesService.getScriptProperties().getProperty('NOTIFICATION_EMAIL')||Session.getEffectiveUser().getEmail();
 if(!email || !/^[^\s,@]+@[^\s,@]+\.[^\s,@]+$/.test(email))throw Error('NOTIFICATION_EMAILに受信先メールを設定してください。');
 return email;
}
function notifyCommunity() {
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(5000))return;
 try {
  const p=PropertiesService.getScriptProperties();
  const cursor=p.getProperty('CURSOR')||'0';
  const d=readCounts_(cursor);
  const total=d.review+d.talk+d.chat+d.art;
  if(!total)return;
  if(MailApp.getRemainingDailyQuota()<1)return;
  const subject='【世界の果てに、戯言を。】'+(d.approval?'承認待ち '+d.approval+'件／':'')+(d.quarantine?'自動隔離 '+d.quarantine+'件／':'')+'新着投稿 '+total+'件';
  const body=['新着投稿：'+total+'件','感想：'+d.review+'件','雑談：'+d.talk+'件','チャット：'+d.chat+'件','ファンアート：'+d.art+'件','新規承認待ち：'+d.approval+'件','自動隔離：'+d.quarantine+'件','現在の画像承認待ち：'+d.art_pending+'件','','管理画面：'+ADMIN_URL,'画像・本文は安全のためメールに添付しません。'].join('\n');
  MailApp.sendEmail(recipient_(),subject,body);
  p.setProperty('CURSOR',d.cursor);
 }finally{lock.releaseLock()}
}
function setupNotifications() {
 const d=readCounts_(PropertiesService.getScriptProperties().getProperty('CURSOR')||'0');
 if(MailApp.getRemainingDailyQuota()<1)throw Error('メール送信上限');
 MailApp.sendEmail(recipient_(),'【世界の果てに、戯言を。】通知接続テスト','通知APIへの接続成功。画像承認待ち：'+d.art_pending+'件\n管理画面：'+ADMIN_URL);
 for(const t of ScriptApp.getProjectTriggers())if(t.getHandlerFunction()==='notifyCommunity')ScriptApp.deleteTrigger(t);
 ScriptApp.newTrigger('notifyCommunity').timeBased().everyMinutes(5).create();
 notifyCommunity();
}
function stopNotifications(){
 for(const t of ScriptApp.getProjectTriggers())if(t.getHandlerFunction()==='notifyCommunity')ScriptApp.deleteTrigger(t);
}
