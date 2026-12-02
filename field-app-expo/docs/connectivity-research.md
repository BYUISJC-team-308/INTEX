# Solomon Islands connectivity notes for the field app

Research checked 1 December 2026. These sources describe national conditions; they do not establish reception at a particular SRCA project site or for every mobile operator.

## Findings

- The Solomon Islands Government announced that its National Broadband Infrastructure Project completed 161 tower sites across all nine provinces in July 2026. The announcement says the project is expected to raise national broadband population coverage from 56% to 86%. The remaining gap and the population-based measure mean app workflows still need to tolerate no service and should not treat coverage as guaranteed at a visit location. [Government of Solomon Islands, 31 July 2026](https://solomons.gov.sb/from-vision-to-reality-161-telecommunications-towers-delivered-nationwide/)
- The Telecommunications Commission Solomon Islands says its coverage figures are expressed as a share of population and points users to detailed operator maps as its authoritative coverage source. Check the relevant operator map when planning field visits; a national figure cannot confirm signal for a specific village, route, or provider. [TCSI network coverage](https://tcsi.org.sb/market/coverage)
- The Solomon Islands National Statistics Office reports that the 2019 Census counted 225,945 people (44.7% of residents aged 12+) as owning a mobile phone in good working condition; it also reports internet use clustered most heavily in Honiara, Guadalcanal, and Western Province. This is older data and describes residents, not the SRCA field-staff device fleet. Avoid assuming every beneficiary has a smartphone or can open an online form. [Solomon Islands National Statistics Office, 2019 Census summary](https://statistics.gov.sb/majority-of-solomon-islanders-use-mobile-phones-for-social-media-2019-census-report/)
- An APNIC Foundation technical report describes the country’s dispersed islands and challenges around affordable rural connectivity and grid power. Its project evidence is from a rural community pilot, so treat it as context rather than a current nationwide speed or coverage measurement. [APNIC Foundation, OASIS Data Garden report](https://apnic.foundation/technical-report/oasis-data-garden-project/)

## Product implications

1. Keep the field form usable and saved on-device before a network request. Sync should resume after reconnection, retain stable IDs, and make retries safe.
2. Keep the main workflow Android-first, single-column, and operable with touch controls on a narrow screen. The Expo implementation follows this direction; install and test it on a representative Android phone before calling the card accepted.
3. Avoid required video, large initial downloads, and automatic photo transfer. Defer photos until the user queues them, compress them, show their upload state, and resume interrupted transfers.
4. Make GPS optional and request it only when the recorder chooses to add location. Preserve a usable report when GPS or network is unavailable.
5. Use the operator’s detailed coverage map for trip planning, but keep offline behavior as the product default for field capture.

## Remaining evidence for S9

This desk research documents current sources and design implications. It does not replace direct interviews with SRCA field staff, a route/device coverage check, or a responsive-device acceptance test. Attach those observations if the team collects them.
