# Contextual travel affiliate placements

The pilot is disabled by default. Existing partner links and practice routes
are unchanged. No affiliate CTA is printed until a specific issued link is entered.

| Placement | Page | Programme evidence |
| --- | --- | --- |
| `madrid_airport` | Madrid city phrasebook | [Welcome Pickups](https://partner.welcomepickups.com/affiliates/) |
| `barcelona_rail` | Barcelona city phrasebook | [Omio](https://www.omio.com/affiliate) |
| `lisbon_rail` | Lisbon city phrasebook | [Omio](https://www.omio.com/affiliate) |
| `vietnam_transport` | Vietnamese course guide + existing pocket-phrase path | [12Go on Travelpayouts](https://www.travelpayouts.com/en/offers/12go-affiliate-program/) |

Launch Madrid first. Record the prior 28 complete days of Intui bookings and commissions for both `guide_travel_spain_madrid` and `travel_spain_madrid`. Welcome Pickups is [Travelpayouts offer 627](https://app.travelpayouts.com/programs/627/about); verify it is connected for LanguagePath and issue the Madrid deep link using `madrid_airport`. The activated Madrid page displays one airport offer; without an approved link the existing Intui behavior is unchanged. Verify coverage, currency, terminal/destination, available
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

## Higher-value placements

| Placement | Context | Qualification before enabling |
| --- | --- | --- |
| spanish_tutor | Spanish dialogue practice | Confirm [Preply publisher approval](https://lp.preply.com/affiliate/), eligible first-lesson terms and Spanish tutor destination. Existing italki remains. |
| spanish_live_class | Spanish live classes | Use Lingoda’s separate commercial affiliate terms, not its individual ambassador offer. Verify the Spanish class destination and renewal disclosure. |
| madrid_market_activity | Madrid market questions | Confirm [Viator publisher approval](https://partnerresources.viator.com/creator/), a specific market activity, its language options and cancellation terms. Existing general tours remain. |
| lisbon_hotel | Lisbon city guide | Confirm [Expedia Group publisher approval](https://partner.expediagroup.com/en-us/solutions/build-your-travel-experience/travel-creator-program), eligible hotel terms and the exact Lisbon destination. The misleading legacy hotel button on this pilot route is hidden; KKday tours remain. |
| teach_abroad_tefl | Teach English Abroad checklist | Confirm [International TEFL Academy affiliate approval](https://www.internationalteflacademy.com/affiliate-program) and the exact course and terms. Keep this out of generic lessons. The standalone checklist adds no local tracking; use provider reporting. |

Turn slots on independently. Verify the exact URL issued for this account before adding it; known-network hostnames alone do not establish approval or a valid destination. Read consented click counts separately from finalized bookings or enrollments. Do not substitute a public program-application link, use an unverified short domain, or guess a referral ID.

The generic travel card keeps KKday for tours and tickets only. Hotels are hidden unless a hotel-specific link is approved and verified; the Lisbon Expedia placement is separately scoped.
