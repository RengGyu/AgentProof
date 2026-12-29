/** Counts visits to the home page only. Other pages, and any query value that is not a campaign label, are never sent. */
export const HOME_VISIT_FILTER = `window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};
window.va("beforeSend",function(event){
  var url=new URL(event.url);
  if(url.pathname!=="/")return null;
  Array.from(url.searchParams.keys()).forEach(function(key){if(!/^(ref|utm_(source|medium|campaign))$/.test(key))url.searchParams.delete(key)});
  url.hash="";
  return Object.assign({},event,{url:url.toString()});
});`;

/** Vercel Web Analytics: no cookies. The script exists only on the deployed site. */
export function HomeVisitCount() {
  return <>
    <script dangerouslySetInnerHTML={{ __html: HOME_VISIT_FILTER }} />
    <script defer src="/_vercel/insights/script.js" />
  </>;
}
