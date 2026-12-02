# CityCare Implementation

## Implemented Enhancements

### Interactive Maps

- Leaflet and OpenStreetMap dependencies were added to complaint reporting, the public community feed, and the admin dashboard.
- Reporting supports map click selection, draggable pins, browser geolocation, and coordinate display.
- Community and admin maps render only complaints with valid saved coordinates.
- Category and status filters control visible complaint markers.
- Failed map resources fall back to a visible map-unavailable state while preserving list/form functionality.

### Duplicate Detection

- Reporting compares category, normalized text similarity, locality fallback, and geographic distance.
- Possible duplicates within approximately 100 metres and with matching text/category trigger a warning modal.
- Citizens may view the existing complaint or explicitly continue with a separate report.
- New complaints retain duplicate references.

### Ward Management

- A `citycare_wards` LocalStorage collection stores ward ID, name, number, area, description, and active status.
- Five clearly labeled demonstration wards are seeded without representing official municipal boundaries.
- Reporting suggests wards from locality and requires a selected ward.
- Admins can add, edit, activate/deactivate, search, filter, and delete wards.
- Admin ward cards show total, resolved, resolution percentage, and the most common category.

### Resolution and Feedback

- Admin editing validates JPG, PNG, and WEBP proof uploads up to 5 MB.
- Resolved complaint records preserve the original evidence image and store a separate resolution proof, remarks, and resolution date.
- Citizen, community, and tracking views use a before-and-after comparison when proof exists.
- Only the resolved complaint owner can submit or edit feedback.
- Feedback stores rating, satisfaction, service quality, comments, and timestamps.
- Admin feedback analytics show average rating, rating distribution, ward satisfaction, and department/category satisfaction.

## Updated LocalStorage Schema

- Existing keys remain unchanged.
- `citycare_wards` stores demonstration ward records.
- `citycare_data_version` records migration version `2`.
- Complaint records extend with `wardId`, `latitude`, `longitude`, `resolutionProof`, `resolutionRemarks`, `resolvedAt`, `feedback`, and `duplicateReferences`.
- Existing complaint objects are normalized at read time without clearing existing data.
