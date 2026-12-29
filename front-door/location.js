// CloudFront Function "docs-threadconnect-location", viewer response, on docs.threadconnect.com.
// The help site behind it is GitHub Pages, which knows itself as docs.connie.one: when it sends a reader on
// to another page it names that address. This keeps the reader on the address they came by.
function handler(event) {
  var response = event.response;
  var location = response.headers.location;
  if (location) location.value = location.value.replace(/^https?:\/\/docs\.connie\.one(?=\/|$)/, 'https://docs.threadconnect.com');
  return response;
}
