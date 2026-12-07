export const COMMERCIAL_CATEGORIES = [
  'Office Space',
  'Retail Shop / Showroom',
  'Commercial Building',
  'Co-working Space',
  'IT Park',
  'Warehouse',
  'Industrial Property',
  'Industrial Land',
  'Hotel / Resort',
  'Hospital / Healthcare',
  'Commercial Project',
  'Pre-leased Property',
] as const

export const COMMERCIAL_SUBCATEGORIES: Record<(typeof COMMERCIAL_CATEGORIES)[number], string[]> = {
  'Office Space': ['Bare Shell Office', 'Warm Shell Office', 'Furnished Office', 'Business Centre'],
  'Retail Shop / Showroom': ['High Street Retail', 'Mall Unit', 'Showroom', 'Food Court Unit'],
  'Commercial Building': ['Standalone Building', 'Business Centre', 'Mixed-use Building'],
  'Co-working Space': ['Managed Office', 'Dedicated Workspace', 'Flexible Workspace'],
  'IT Park': ['IT Office', 'SEZ Office', 'Technology Campus'],
  Warehouse: ['Grade A Warehouse', 'Cold Storage', 'Logistics Facility'],
  'Industrial Property': ['Factory', 'Manufacturing Unit', 'Industrial Shed'],
  'Industrial Land': ['Industrial Plot', 'Logistics Land', 'Manufacturing Land'],
  'Hotel / Resort': ['Hotel', 'Resort', 'Serviced Apartment'],
  'Hospital / Healthcare': ['Hospital', 'Clinic', 'Diagnostic Centre'],
  'Commercial Project': ['Business Park', 'Mixed-use Project', 'Commercial Complex'],
  'Pre-leased Property': ['Pre-leased Office', 'Pre-leased Retail', 'Pre-leased Industrial'],
}

export const LISTING_TYPES = ['Sale', 'Lease', 'Rent'] as const
export const PROPERTY_AVAILABILITY = ['Ready to Move', 'Under Construction', 'Upcoming'] as const
export const PROPERTY_CONDITIONS = ['New', 'Resale', 'Renovated'] as const
export const OWNERSHIP_TYPES = ['Freehold', 'Leasehold', 'Other'] as const
export const AREA_UNITS = ['Sq. Ft.', 'Sq. Yards', 'Acres'] as const
export const PROPERTY_FACING = [
  'North',
  'South',
  'East',
  'West',
  'North-East',
  'North-West',
  'South-East',
  'South-West',
] as const
export const FURNISHING_STATUSES = ['Furnished', 'Semi-Furnished', 'Unfurnished'] as const
export const MAINTENANCE_FREQUENCIES = ['Monthly', 'Quarterly', 'Yearly'] as const
export const DURATION_UNITS = ['Months', 'Years'] as const
export const COMMERCIAL_AMENITIES = [
  '24/7 Security',
  'CCTV Surveillance',
  'Power Backup',
  'Lift / Elevator',
  'Central Air Conditioning',
  'Visitor Parking',
  'Dedicated Parking',
  'Fire Safety System',
  'Conference Room',
  'Reception Area',
  'Cafeteria / Food Court',
  'Gym / Recreation',
  'Internet Connectivity',
  'Loading / Unloading Facility',
  'Water Supply',
] as const

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const
