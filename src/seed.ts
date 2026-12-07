/**
 * Seeds the local database with demo accounts, listings, blog posts and enquiries.
 *
 *   pnpm seed
 *
 * Safe to run more than once: records that already exist (matched by email or
 * slug) are skipped. Demo images are downloaded from Unsplash; if a download
 * fails, that record is created without an image.
 */
import { getPayload, type Payload } from 'payload'
import config from './payload.config'
import type { Listing, Media, User } from './payload-types'

const DEMO_PASSWORD = 'Password@123'

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=80`

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function uploadImage(payload: Payload, url: string, alt: string, name: string) {
  const filename = `${name}.jpg`
  const existing = await payload.find({ overrideAccess: true,
    collection: 'media',
    where: { filename: { equals: filename } },
    limit: 1,
  })
  if (existing.docs[0]) return existing.docs[0] as Media

  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = Buffer.from(await res.arrayBuffer())
    return (await payload.create({ overrideAccess: true,
      collection: 'media',
      data: { alt },
      file: { data, mimetype: 'image/jpeg', name: filename, size: data.length },
    })) as Media
  } catch (error) {
    payload.logger.warn(`Skipping image "${name}": ${(error as Error).message}`)
    return null
  }
}

async function upsertUser(
  payload: Payload,
  data: { name: string; email: string; role: User['role']; phone?: string; company?: string },
) {
  const existing = await payload.find({ overrideAccess: true,
    collection: 'users',
    where: { email: { equals: data.email } },
    limit: 1,
  })
  const user =
    existing.docs[0] ??
    (await payload.create({
      overrideAccess: true,
      collection: 'users',
      data: { ...data, password: DEMO_PASSWORD, status: 'active' },
    }))
  // The Users beforeValidate hook downgrades `super-admin` to `buyer` on create
  // unless a CMS admin is making the request, so set the role in a separate update.
  if (user.role !== data.role) {
    return payload.update({
      overrideAccess: true,
      collection: 'users',
      id: user.id,
      data: { role: data.role },
    })
  }
  return user
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

type ListingSeed = Omit<Listing, 'id' | 'owner' | 'images' | 'updatedAt' | 'createdAt' | 'slug'> & {
  slug: string
  ownerKey: 'seller1' | 'seller2'
  image: string
}

const listings: ListingSeed[] = [
  {
    title: 'Grade A Office Floor in Bandra Kurla Complex',
    slug: 'grade-a-office-bkc-mumbai',
    description:
      'Full floor of warm-shell Grade A office space in BKC with floor-to-ceiling glazing, efficient floor plate and direct access to the Western Express Highway. Ideal for corporate headquarters or financial services firms.',
    propertyType: 'Office Space',
    propertySubcategory: 'Warm Shell Office',
    listingType: 'Sale',
    availability: 'Ready to Move',
    condition: 'New',
    ownershipType: 'Freehold',
    price: 485000000,
    pricePerSqFt: 38800,
    city: 'Mumbai',
    state: 'Maharashtra',
    locality: 'Bandra Kurla Complex',
    microMarket: 'BKC G Block',
    address: 'G Block, Bandra Kurla Complex, Bandra East',
    pinCode: '400051',
    bedrooms: 0,
    bathrooms: 6,
    washrooms: 6,
    areaSqFt: 12500,
    carpetArea: 9800,
    builtUpArea: 12500,
    areaUnit: 'Sq. Ft.',
    floorNumber: 9,
    totalFloors: 18,
    buildingName: 'One BKC Tower',
    propertyFacing: 'West',
    furnishingStatus: 'Unfurnished',
    parkingAvailable: true,
    parkingSpaces: 20,
    powerBackup: true,
    liftAvailable: true,
    negotiable: true,
    amenities: ['24/7 Security', 'CCTV Surveillance', 'Power Backup', 'Lift / Elevator', 'Central Air Conditioning', 'Dedicated Parking', 'Fire Safety System'],
    status: 'active',
    featured: true,
    ownerKey: 'seller1',
    image: '1486406146926-c627a92ad1ab',
  },
  {
    title: 'Pre-leased IT Office with Global Tenant, Whitefield',
    slug: 'pre-leased-it-office-whitefield',
    description:
      'Fully leased IT office in a SEZ campus with a 9-year lease to a multinational technology tenant. 15% escalation every three years and a 3-year lock-in deliver steady, inflation-linked rental income.',
    propertyType: 'Pre-leased Property',
    propertySubcategory: 'Pre-leased Office',
    listingType: 'Sale',
    availability: 'Ready to Move',
    condition: 'Resale',
    ownershipType: 'Freehold',
    price: 320000000,
    expectedRentalYield: 8.2,
    escalationClause: 15,
    lockInPeriod: 3,
    lockInPeriodUnit: 'Years',
    city: 'Bengaluru',
    state: 'Karnataka',
    locality: 'Whitefield',
    microMarket: 'ITPL Main Road',
    address: 'ITPL Main Road, Whitefield',
    pinCode: '560066',
    bedrooms: 0,
    bathrooms: 8,
    washrooms: 8,
    areaSqFt: 22000,
    areaUnit: 'Sq. Ft.',
    floorNumber: 4,
    totalFloors: 10,
    buildingName: 'Prestige Tech Park',
    furnishingStatus: 'Furnished',
    parkingAvailable: true,
    parkingSpaces: 35,
    powerBackup: true,
    liftAvailable: true,
    amenities: ['24/7 Security', 'Power Backup', 'Lift / Elevator', 'Central Air Conditioning', 'Cafeteria / Food Court', 'Internet Connectivity', 'Fire Safety System'],
    status: 'active',
    featured: true,
    ownerKey: 'seller2',
    image: '1497366216548-37526070297c',
  },
  {
    title: 'High Street Retail Showroom on MG Road',
    slug: 'high-street-showroom-mg-road-gurugram',
    description:
      'Double-height ground floor showroom with 40 ft frontage on MG Road, Gurugram. Excellent visibility and footfall, suited to premium fashion, automobile or electronics brands.',
    propertyType: 'Retail Shop / Showroom',
    propertySubcategory: 'Showroom',
    listingType: 'Lease',
    availability: 'Ready to Move',
    condition: 'Renovated',
    ownershipType: 'Leasehold',
    price: 1450000,
    expectedRentAmount: 1450000,
    securityDeposit: 8700000,
    maintenanceCharges: 95000,
    maintenanceFrequency: 'Monthly',
    leaseDuration: 9,
    leaseDurationUnit: 'Years',
    lockInPeriod: 3,
    lockInPeriodUnit: 'Years',
    escalationClause: 5,
    city: 'Gurugram',
    state: 'Haryana',
    locality: 'MG Road',
    address: 'Near MG Road Metro Station, Sector 28',
    pinCode: '122002',
    bedrooms: 0,
    bathrooms: 2,
    washrooms: 2,
    areaSqFt: 4200,
    areaUnit: 'Sq. Ft.',
    floorNumber: 0,
    totalFloors: 4,
    propertyFacing: 'North',
    furnishingStatus: 'Semi-Furnished',
    parkingAvailable: true,
    parkingSpaces: 6,
    powerBackup: true,
    negotiable: true,
    amenities: ['24/7 Security', 'CCTV Surveillance', 'Power Backup', 'Visitor Parking'],
    status: 'active',
    featured: true,
    ownerKey: 'seller1',
    image: '1441986300917-64674bd600d8',
  },
  {
    title: 'Grade A Warehouse near Chakan Industrial Belt',
    slug: 'grade-a-warehouse-chakan-pune',
    description:
      'Pre-engineered Grade A warehouse with 12 m clear height, FM2 flooring, 8 dock levellers and 24/7 security. Five minutes from the Pune–Nashik highway.',
    propertyType: 'Warehouse',
    propertySubcategory: 'Grade A Warehouse',
    listingType: 'Rent',
    availability: 'Ready to Move',
    condition: 'New',
    ownershipType: 'Freehold',
    price: 1680000,
    expectedRentAmount: 1680000,
    securityDeposit: 10080000,
    leaseDuration: 5,
    leaseDurationUnit: 'Years',
    city: 'Pune',
    state: 'Maharashtra',
    locality: 'Chakan',
    address: 'MIDC Phase II, Chakan',
    pinCode: '410501',
    bedrooms: 0,
    bathrooms: 4,
    washrooms: 4,
    areaSqFt: 60000,
    landArea: 3,
    areaUnit: 'Sq. Ft.',
    parkingAvailable: true,
    parkingSpaces: 15,
    powerBackup: true,
    amenities: ['24/7 Security', 'CCTV Surveillance', 'Power Backup', 'Loading / Unloading Facility', 'Fire Safety System', 'Water Supply'],
    status: 'active',
    ownerKey: 'seller2',
    image: '1553413077-190dd305871c',
  },
  {
    title: 'Managed Co-working Floor in HITEC City',
    slug: 'managed-coworking-hitec-city',
    description:
      'Plug-and-play managed office with 220 workstations, 6 meeting rooms, phone booths and a café. Flexible terms from 12 months.',
    propertyType: 'Co-working Space',
    propertySubcategory: 'Managed Office',
    listingType: 'Rent',
    availability: 'Ready to Move',
    condition: 'New',
    price: 2200000,
    expectedRentAmount: 2200000,
    securityDeposit: 6600000,
    leaseDuration: 12,
    leaseDurationUnit: 'Months',
    city: 'Hyderabad',
    state: 'Telangana',
    locality: 'HITEC City',
    address: 'Cyber Towers Road, HITEC City, Madhapur',
    pinCode: '500081',
    bedrooms: 0,
    bathrooms: 6,
    washrooms: 6,
    areaSqFt: 18000,
    areaUnit: 'Sq. Ft.',
    floorNumber: 7,
    totalFloors: 14,
    furnishingStatus: 'Furnished',
    parkingAvailable: true,
    parkingSpaces: 25,
    powerBackup: true,
    liftAvailable: true,
    amenities: ['24/7 Security', 'Power Backup', 'Lift / Elevator', 'Central Air Conditioning', 'Conference Room', 'Reception Area', 'Cafeteria / Food Court', 'Internet Connectivity'],
    status: 'active',
    ownerKey: 'seller1',
    image: '1497366811353-6870744d04b2',
  },
  {
    title: 'Riverside Business Park – Phase 2 Launch',
    slug: 'riverside-business-park-phase-2',
    description:
      'New commercial project with office suites from 1,200 sq ft, a retail podium and a 2-acre central plaza. RERA registered, possession expected in 2028.',
    propertyType: 'Commercial Project',
    propertySubcategory: 'Business Park',
    listingType: 'Sale',
    availability: 'Under Construction',
    condition: 'New',
    ownershipType: 'Freehold',
    price: 21500000,
    pricePerSqFt: 17900,
    city: 'Noida',
    state: 'Uttar Pradesh',
    locality: 'Sector 132',
    address: 'Noida–Greater Noida Expressway, Sector 132',
    pinCode: '201304',
    bedrooms: 0,
    bathrooms: 1,
    areaSqFt: 1200,
    areaUnit: 'Sq. Ft.',
    totalFloors: 22,
    buildingName: 'Riverside Business Park',
    furnishingStatus: 'Unfurnished',
    parkingAvailable: true,
    parkingSpaces: 1,
    powerBackup: true,
    liftAvailable: true,
    amenities: ['24/7 Security', 'Power Backup', 'Lift / Elevator', 'Visitor Parking', 'Cafeteria / Food Court', 'Gym / Recreation'],
    status: 'active',
    featured: true,
    ownerKey: 'seller2',
    image: '1504307651254-35680f356dfd',
  },
  {
    title: 'Sea-view 4 BHK Apartment in Worli',
    slug: 'sea-view-4bhk-worli',
    description:
      'Premium 4 BHK residence on a high floor with uninterrupted Arabian Sea views, Italian marble flooring and three covered parking slots.',
    propertyType: 'Apartment',
    listingType: 'Sale',
    availability: 'Ready to Move',
    condition: 'Resale',
    ownershipType: 'Freehold',
    price: 128000000,
    city: 'Mumbai',
    state: 'Maharashtra',
    locality: 'Worli',
    address: 'Dr Annie Besant Road, Worli',
    pinCode: '400018',
    bedrooms: 4,
    bathrooms: 5,
    areaSqFt: 3100,
    areaUnit: 'Sq. Ft.',
    floorNumber: 38,
    totalFloors: 60,
    propertyFacing: 'West',
    furnishingStatus: 'Semi-Furnished',
    parkingAvailable: true,
    parkingSpaces: 3,
    powerBackup: true,
    liftAvailable: true,
    amenities: ['24/7 Security', 'Power Backup', 'Lift / Elevator', 'Gym / Recreation'],
    status: 'active',
    ownerKey: 'seller1',
    image: '1545324418-cc1a3fa10c00',
  },
  {
    title: 'Independent Villa with Garden, Sarjapur Road',
    slug: 'independent-villa-sarjapur-road',
    description:
      'Contemporary 4 BHK villa in a gated community with a private garden, home office and a clubhouse with pool.',
    propertyType: 'Villa',
    listingType: 'Sale',
    availability: 'Ready to Move',
    condition: 'New',
    ownershipType: 'Freehold',
    price: 42500000,
    city: 'Bengaluru',
    state: 'Karnataka',
    locality: 'Sarjapur Road',
    address: 'Off Sarjapur Road, Dommasandra',
    pinCode: '562125',
    bedrooms: 4,
    bathrooms: 4,
    areaSqFt: 3600,
    landArea: 2400,
    areaUnit: 'Sq. Ft.',
    propertyFacing: 'East',
    furnishingStatus: 'Unfurnished',
    parkingAvailable: true,
    parkingSpaces: 2,
    powerBackup: true,
    amenities: ['24/7 Security', 'CCTV Surveillance', 'Power Backup', 'Gym / Recreation', 'Water Supply'],
    status: 'active',
    ownerKey: 'seller2',
    image: '1600585154340-be6161a56a0c',
  },
  {
    title: 'Industrial Plot in Sriperumbudur SIPCOT',
    slug: 'industrial-plot-sriperumbudur',
    description:
      'Five-acre industrial plot inside SIPCOT with approved layout, 33 kV power and wide internal roads. Suitable for manufacturing or logistics.',
    propertyType: 'Industrial Land',
    propertySubcategory: 'Industrial Plot',
    listingType: 'Sale',
    availability: 'Upcoming',
    ownershipType: 'Leasehold',
    price: 175000000,
    city: 'Chennai',
    state: 'Tamil Nadu',
    locality: 'Sriperumbudur',
    address: 'SIPCOT Industrial Park, Sriperumbudur',
    pinCode: '602105',
    bedrooms: 0,
    bathrooms: 0,
    areaSqFt: 217800,
    landArea: 5,
    areaUnit: 'Acres',
    amenities: ['Water Supply', 'Power Backup'],
    status: 'pending',
    ownerKey: 'seller1',
    image: '1460317442991-0ec209397118',
  },
  {
    title: 'Corner Retail Unit in Koregaon Park',
    slug: 'corner-retail-koregaon-park',
    description: 'Corner retail unit on North Main Road with two-side frontage. Sold in 2026.',
    propertyType: 'Retail Shop / Showroom',
    propertySubcategory: 'High Street Retail',
    listingType: 'Sale',
    availability: 'Ready to Move',
    condition: 'Resale',
    price: 36000000,
    city: 'Pune',
    state: 'Maharashtra',
    locality: 'Koregaon Park',
    address: 'North Main Road, Koregaon Park',
    pinCode: '411001',
    bedrooms: 0,
    bathrooms: 1,
    areaSqFt: 1450,
    areaUnit: 'Sq. Ft.',
    status: 'sold',
    ownerKey: 'seller2',
    image: '1560518883-ce09059eeffa',
  },
]

const blogs = [
  {
    title: 'Why Pre-leased Offices Are Drawing Investors in 2026',
    slug: 'why-pre-leased-offices-are-drawing-investors',
    category: 'investment' as const,
    excerpt:
      'Stable yields, long leases and built-in escalations make pre-leased Grade A offices one of the most predictable commercial real estate plays in India.',
    content:
      'Pre-leased commercial property gives investors rental income from day one. With Grade A office absorption rising across Bengaluru, Hyderabad and Pune, institutional-quality assets with multinational tenants are yielding 7.5–8.5%.\n\nWhat to check before you buy:\n\n1. Tenant quality and remaining lease term.\n2. Lock-in period and escalation clause.\n3. Building grade, maintenance and occupancy certificate.\n4. Title and approvals.\n\nA well-structured pre-leased asset can deliver predictable cash flow with capital appreciation on top.',
    image: '1486406146926-c627a92ad1ab',
    status: 'published' as const,
  },
  {
    title: 'A Buyer’s Checklist for Commercial Property in India',
    slug: 'buyers-checklist-commercial-property-india',
    category: 'buying-guides' as const,
    excerpt: 'From title verification to carpet-area math, here is what every first-time commercial buyer should check.',
    content:
      'Buying commercial property is different from buying a home. Start with zoning and permitted use, then verify the title chain for at least 30 years.\n\nCompare carpet area, not super built-up area, and ask for the loading factor. Check maintenance charges, parking allocation and power load.\n\nFinally, review the RERA registration for under-construction projects and insist on a registered sale agreement.',
    image: '1497366216548-37526070297c',
    status: 'published' as const,
  },
  {
    title: 'Warehousing Demand Climbs Along India’s Industrial Corridors',
    slug: 'warehousing-demand-industrial-corridors',
    category: 'market-insights' as const,
    excerpt: 'E-commerce and manufacturing are pushing Grade A warehouse leasing to record highs around Pune, Chennai and NCR.',
    content:
      'Warehouse leasing across India’s top eight markets grew strongly this year, led by third-party logistics and e-commerce.\n\nChakan in Pune, Sriperumbudur near Chennai and the Delhi–Mumbai Industrial Corridor remain the most active micro-markets. Developers are responding with taller clear heights, better floor loading and ESG-certified buildings.',
    image: '1553413077-190dd305871c',
    status: 'published' as const,
  },
  {
    title: 'How to Price Your Office Space for a Faster Sale',
    slug: 'how-to-price-office-space-faster-sale',
    category: 'selling-guides' as const,
    excerpt: 'Use comparable transactions, rental yield and buyer demand to set a price that attracts serious offers.',
    content:
      'Pricing is the single biggest factor in how quickly a commercial property sells. Start with recent transactions in the same building or micro-market.\n\nIf the property is leased, buyers will value it on yield, so calculate the net rent after maintenance and taxes. Present clean documentation and clear photos to build confidence.',
    image: '1497366811353-6870744d04b2',
    status: 'published' as const,
  },
  {
    title: 'NOETIQ Exchange Opens Listings in Hyderabad (Draft)',
    slug: 'noetiq-exchange-opens-hyderabad',
    category: 'noetiq-news' as const,
    excerpt: 'Draft announcement — not yet published.',
    content: 'This is a draft post. Publish it from the admin panel to see it on the Insights page.',
    image: '',
    status: 'draft' as const,
  },
]

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------

async function seed() {
  const payload = await getPayload({ config })
  payload.logger.info('Seeding demo data…')

  // CMS admin (Payload /admin)
  const adminEmail = 'admin@noetiq.local'
  const existingAdmin = await payload.find({ overrideAccess: true,
    collection: 'admins',
    where: { email: { equals: adminEmail } },
    limit: 1,
  })
  if (!existingAdmin.docs[0]) {
    await payload.create({ overrideAccess: true,
      collection: 'admins',
      data: { email: adminEmail, password: DEMO_PASSWORD },
    })
  }

  // App users
  const superAdmin = await upsertUser(payload, {
    name: 'Neha Kapoor',
    email: 'superadmin@noetiq.local',
    role: 'super-admin',
    phone: '+91 98200 00001',
    company: 'NOETIQ Exchange',
  })
  const seller1 = await upsertUser(payload, {
    name: 'Arjun Mehta',
    email: 'seller@noetiq.local',
    role: 'seller',
    phone: '+91 98200 00002',
    company: 'Mehta Realty Advisors',
  })
  const seller2 = await upsertUser(payload, {
    name: 'Priya Shah',
    email: 'seller2@noetiq.local',
    role: 'seller',
    phone: '+91 98200 00003',
    company: 'Skyline Developers',
  })
  const buyer = await upsertUser(payload, {
    name: 'Rohan Verma',
    email: 'buyer@noetiq.local',
    role: 'buyer',
    phone: '+91 98200 00004',
    company: 'Verma Family Office',
  })
  const owners = { seller1, seller2 }

  // Listings
  const createdListings: Listing[] = []
  for (const { ownerKey, image, ...data } of listings) {
    const existing = await payload.find({ overrideAccess: true,
      collection: 'listings',
      where: { slug: { equals: data.slug } },
      limit: 1,
    })
    if (existing.docs[0]) {
      createdListings.push(existing.docs[0])
      continue
    }
    const media = await uploadImage(payload, unsplash(image), data.title, `listing-${data.slug}`)
    const listing = await payload.create({ overrideAccess: true,
      collection: 'listings',
      data: { ...data, owner: owners[ownerKey].id, images: media ? [media.id] : [] },
    })
    createdListings.push(listing)
  }

  // Blogs
  for (const { image, status, ...data } of blogs) {
    const existing = await payload.find({ overrideAccess: true,
      collection: 'blogs',
      where: { slug: { equals: data.slug } },
      draft: true,
      limit: 1,
    })
    if (existing.docs[0]) continue
    const media = image
      ? await uploadImage(payload, unsplash(image), data.title, `blog-${data.slug}`)
      : null
    await payload.create({ overrideAccess: true,
      collection: 'blogs',
      data: { ...data, byline: 'NOETIQ Editorial', featuredImage: media?.id, _status: status },
      draft: status === 'draft',
    })
  }

  // Enquiries from the demo buyer
  const enquiries = [
    {
      slug: 'grade-a-office-bkc-mumbai',
      subject: 'Site visit for BKC office floor',
      message: 'We are looking for 10,000–13,000 sq ft for our new headquarters. Could we schedule a site visit next week?',
      status: 'contacted' as const,
    },
    {
      slug: 'pre-leased-it-office-whitefield',
      subject: 'Lease documents for Whitefield asset',
      message: 'Please share the lease deed, tenant details and the last 12 months of rent receipts.',
      status: 'new' as const,
    },
    {
      slug: 'high-street-showroom-mg-road-gurugram',
      subject: 'Is the rent negotiable?',
      message: 'We are a premium apparel brand. Is there flexibility on the rent and the security deposit?',
      status: 'new' as const,
    },
  ]
  for (const enquiry of enquiries) {
    const listing = createdListings.find((l) => l.slug === enquiry.slug)
    if (!listing) continue
    const existing = await payload.find({ overrideAccess: true,
      collection: 'inquiries',
      where: { and: [{ subject: { equals: enquiry.subject } }, { buyer: { equals: buyer.id } }] },
      limit: 1,
    })
    if (existing.docs[0]) continue
    await payload.create({ overrideAccess: true,
      collection: 'inquiries',
      data: {
        subject: enquiry.subject,
        message: enquiry.message,
        listing: listing.id,
        buyer: buyer.id,
        status: enquiry.status,
      },
    })
  }

  payload.logger.info(
    `Done. Super admin: ${superAdmin.email} · Sellers: ${seller1.email}, ${seller2.email} · Buyer: ${buyer.email} · Password: ${DEMO_PASSWORD}`,
  )
  process.exit(0)
}

// Top-level await: `payload run` only waits for the module to finish loading.
try {
  await seed()
} catch (error) {
  console.error(error)
  process.exit(1)
}
