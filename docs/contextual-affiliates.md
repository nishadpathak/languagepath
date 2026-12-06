# Contextual travel affiliate placements

The pilot is disabled by default. Existing partner links and practice routes
are unchanged. No affiliate CTA is printed until a specific issued link is entered.

| Placement | Page | Programme evidence |
| --- | --- | --- |
| `madrid_airport` | Madrid city phrasebook | [Welcome Pickups](https://partner.welcomepickups.com/affiliates/) |
| `barcelona_rail` | Barcelona city phrasebook | [Omio](https://www.omio.com/affiliate) |
| `lisbon_rail` | Lisbon city phrasebook | [Omio](https://www.omio.com/affiliate) |
| `vietnam_transport` | Vietnamese course guide + existing pocket-phrase path | [12Go on Travelpayouts](https://www.travelpayouts.com/en/offers/12go-affiliate-program/) |

Launch Madrid first. Verify coverage, currency, terminal/destination, available
vehicle/luggage terms, tracking, and allowed promotional channel. Check actual rail
routes and R/T direction for Omio, an actual Vietnam rail/bus search for 12Go,
and commercial terms in the approved account. The links above are programmes,
not earning links. Do not copy an existing account marker to a new programme.

After approval enter one verified link per placement in
`tools/contextual-affiliate-links.json` as an object containing `url` and
`approvedFor: "languagepath.org"`. Preserve the network-issued URL. If a new
hostname is required, validate its redirects and explicitly allow-list the
host only for that merchant. Removing an entry rolls back that placement.
Check `node tools/check-affiliates.js`, rebuild, and verify the lesson, link
and disclosure on phone and desktop. Only record clicks with consent; confirm
bookings and commissions separately in the approved networks.
