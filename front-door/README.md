# docs.threadconnect.com: the front door of the help site

The help site is GitHub Pages, which allows one address: docs.connie.one (`static/CNAME`). Leave that file alone.
docs.threadconnect.com is an Amazon CloudFront distribution in front of the same site (29 Dec 2026, CEO's yes).

| Piece | Value |
|---|---|
| Distribution | E3GDV1R93Q2KTO, d1sfvh9t8gt4h5.cloudfront.net (account 022477736297), settings in `distribution.json` |
| Function | `docs-threadconnect-location` (`location.js`): keeps redirects on the new address |
| Certificate | `*.threadconnect.com` in ACM us-east-1, renews by itself |
| DNS | GoDaddy, threadconnect.com: CNAME `docs` |

A page changed on the site shows here within about 10 minutes. To undo: remove the `docs` record at GoDaddy.
`whats-new.json` and `roadmap.json` still name docs.connie.one inside, because the Showroom trusts only that address until its next release.
