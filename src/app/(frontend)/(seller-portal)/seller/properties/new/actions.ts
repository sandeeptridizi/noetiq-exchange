'use server'

import config from '@payload-config'
import { getPayload } from 'payload'
import { redirect } from 'next/navigation'
import {
  AREA_UNITS,
  COMMERCIAL_AMENITIES,
  COMMERCIAL_CATEGORIES,
  COMMERCIAL_SUBCATEGORIES,
  DURATION_UNITS,
  FURNISHING_STATUSES,
  INDIAN_STATES,
  LISTING_TYPES,
  MAINTENANCE_FREQUENCIES,
  OWNERSHIP_TYPES,
  PROPERTY_AVAILABILITY,
  PROPERTY_CONDITIONS,
  PROPERTY_FACING,
} from '@/lib/commercial-property'
import { getCurrentUser } from '@/lib/app-auth'
import { INDIAN_CITIES } from '@/lib/india'

export type ListingState = { error?: string }

const text = (data: FormData, key: string) => String(data.get(key) ?? '').trim()
const optionalText = (data: FormData, key: string) => text(data, key) || undefined
const number = (data: FormData, key: string) => Number(text(data, key))
const optionalNumber = (data: FormData, key: string) => {
  const value = text(data, key)
  return value ? Number(value) : undefined
}
const yesNo = (data: FormData, key: string) => text(data, key) === 'yes'
const files = (data: FormData, key: string) =>
  data.getAll(key).filter((value): value is File => value instanceof File && value.size > 0)

function included<T extends readonly string[]>(options: T, value: string): value is T[number] {
  return options.includes(value as T[number])
}

function validateFiles(
  selected: File[],
  options: { label: string; maxCount: number; maxBytes: number; mimeTypes: string[] },
) {
  if (selected.length > options.maxCount) {
    return `Add no more than ${options.maxCount} ${options.label.toLowerCase()} files.`
  }
  for (const file of selected) {
    if (file.size > options.maxBytes) {
      return `${file.name} is too large for ${options.label.toLowerCase()}.`
    }
    if (!options.mimeTypes.includes(file.type)) {
      return `${file.name} is not a supported ${options.label.toLowerCase()} format.`
    }
  }
}

async function uploadMedia({
  file,
  alt,
  user,
}: {
  file: File
  alt: string
  user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>
}) {
  const payload = await getPayload({ config })
  return payload.create({
    collection: 'media',
    overrideAccess: false,
    user,
    data: { alt },
    file: {
      data: Buffer.from(await file.arrayBuffer()),
      mimetype: file.type,
      name: file.name,
      size: file.size,
    },
  })
}

export async function createListingAction(
  _state: ListingState,
  formData: FormData,
): Promise<ListingState> {
  const user = await getCurrentUser()
  if (!user || user.role !== 'seller') return { error: 'Sign in as a seller to add a property.' }

  const title = text(formData, 'title')
  const propertyType = text(formData, 'propertyType')
  const propertySubcategory = text(formData, 'propertySubcategory')
  const listingType = text(formData, 'listingType')
  const description = text(formData, 'description')
  const availability = text(formData, 'availability')
  const condition = text(formData, 'condition')
  const ownershipType = text(formData, 'ownershipType')
  const state = text(formData, 'state')
  const city = text(formData, 'city')
  const address = text(formData, 'address')
  const pinCode = text(formData, 'pinCode')
  const totalPropertyArea = number(formData, 'totalPropertyArea')
  const areaUnit = text(formData, 'areaUnit')
  const washrooms = number(formData, 'washrooms')
  const expectedSalePrice = optionalNumber(formData, 'expectedSalePrice')
  const expectedRentAmount = optionalNumber(formData, 'expectedRentAmount')
  const amenities = formData
    .getAll('amenities')
    .map(String)
    .filter((value) => included(COMMERCIAL_AMENITIES, value))
  const imageFiles = files(formData, 'images')
  const videoFiles = files(formData, 'videos')
  const documentFiles = files(formData, 'documents')

  if (title.length < 4) return { error: 'Enter a descriptive property title.' }
  if (!included(COMMERCIAL_CATEGORIES, propertyType)) {
    return { error: 'Choose a valid commercial property category.' }
  }
  if (!COMMERCIAL_SUBCATEGORIES[propertyType].includes(propertySubcategory)) {
    return { error: 'Choose a valid property subcategory.' }
  }
  if (!included(LISTING_TYPES, listingType)) return { error: 'Choose Sale, Lease, or Rent.' }
  if (description.length < 30) return { error: 'Add a description of at least 30 characters.' }
  if (!included(PROPERTY_AVAILABILITY, availability)) {
    return { error: 'Choose the property availability.' }
  }
  if (!included(PROPERTY_CONDITIONS, condition)) {
    return { error: 'Choose the property condition.' }
  }
  if (!included(OWNERSHIP_TYPES, ownershipType)) return { error: 'Choose an ownership type.' }
  if (!included(INDIAN_STATES, state)) return { error: 'Choose an Indian state.' }
  if (!INDIAN_CITIES.includes(city as (typeof INDIAN_CITIES)[number])) {
    return { error: 'Choose a supported Indian city.' }
  }
  if (!address) return { error: 'Enter the complete property address.' }
  if (!/^[1-9][0-9]{5}$/.test(pinCode)) return { error: 'Enter a valid 6-digit Indian PIN code.' }
  if (!Number.isFinite(totalPropertyArea) || totalPropertyArea <= 0) {
    return { error: 'Enter a total property area greater than zero.' }
  }
  if (!included(AREA_UNITS, areaUnit)) return { error: 'Choose a valid area unit.' }
  if (!Number.isFinite(washrooms) || washrooms < 0) {
    return { error: 'Enter a valid number of washrooms.' }
  }
  if (listingType === 'Sale' && (!expectedSalePrice || expectedSalePrice <= 0)) {
    return { error: 'Enter the expected sale price.' }
  }
  if (
    (listingType === 'Lease' || listingType === 'Rent') &&
    (!expectedRentAmount || expectedRentAmount <= 0)
  ) {
    return { error: `Enter the expected ${listingType.toLowerCase()} amount.` }
  }

  const optionalNumbers = [
    'carpetArea',
    'builtUpArea',
    'superBuiltUpArea',
    'landArea',
    'floorNumber',
    'totalFloors',
    'parkingSpaces',
    'pricePerSqFt',
    'securityDeposit',
    'maintenanceCharges',
    'leaseDuration',
    'lockInPeriod',
    'escalationClause',
    'expectedRentalYield',
  ] as const
  const parsedNumbers = Object.fromEntries(
    optionalNumbers.map((key) => [key, optionalNumber(formData, key)]),
  ) as Record<(typeof optionalNumbers)[number], number | undefined>
  if (
    Object.values(parsedNumbers).some(
      (value) => value !== undefined && (!Number.isFinite(value) || value < 0),
    )
  ) {
    return { error: 'Area, floor, parking, and pricing values cannot be negative.' }
  }

  const mapLocationUrl = optionalText(formData, 'mapLocationUrl')
  if (mapLocationUrl) {
    try {
      const url = new URL(mapLocationUrl)
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error()
    } catch {
      return { error: 'Enter a valid Google Maps or location URL.' }
    }
  }

  const propertyFacing = optionalText(formData, 'propertyFacing')
  const furnishingStatus = optionalText(formData, 'furnishingStatus')
  const maintenanceFrequency = optionalText(formData, 'maintenanceFrequency')
  const leaseDurationUnit = optionalText(formData, 'leaseDurationUnit')
  const lockInPeriodUnit = optionalText(formData, 'lockInPeriodUnit')
  if (propertyFacing && !included(PROPERTY_FACING, propertyFacing)) {
    return { error: 'Choose a valid property facing.' }
  }
  if (furnishingStatus && !included(FURNISHING_STATUSES, furnishingStatus)) {
    return { error: 'Choose a valid furnishing status.' }
  }
  if (maintenanceFrequency && !included(MAINTENANCE_FREQUENCIES, maintenanceFrequency)) {
    return { error: 'Choose a valid maintenance frequency.' }
  }
  if (leaseDurationUnit && !included(DURATION_UNITS, leaseDurationUnit)) {
    return { error: 'Choose a valid lease duration unit.' }
  }
  if (lockInPeriodUnit && !included(DURATION_UNITS, lockInPeriodUnit)) {
    return { error: 'Choose a valid lock-in period unit.' }
  }

  const fileError =
    validateFiles(imageFiles, {
      label: 'Images',
      maxCount: 12,
      maxBytes: 10 * 1024 * 1024,
      mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    }) ??
    validateFiles(videoFiles, {
      label: 'Videos',
      maxCount: 3,
      maxBytes: 100 * 1024 * 1024,
      mimeTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
    }) ??
    validateFiles(documentFiles, {
      label: 'Documents',
      maxCount: 6,
      maxBytes: 20 * 1024 * 1024,
      mimeTypes: ['application/pdf'],
    })
  if (fileError) return { error: fileError }

  const areaInSqFt =
    areaUnit === 'Acres'
      ? totalPropertyArea * 43560
      : areaUnit === 'Sq. Yards'
        ? totalPropertyArea * 9
        : totalPropertyArea
  const price = listingType === 'Sale' ? expectedSalePrice! : expectedRentAmount!

  try {
    const payload = await getPayload({ config })
    const listing = await payload.create({
      collection: 'listings',
      overrideAccess: false,
      user,
      data: {
        title,
        slug: title,
        description,
        propertyType,
        propertySubcategory,
        listingType,
        availability,
        condition,
        ownershipType,
        price,
        country: 'India',
        state,
        city,
        locality: optionalText(formData, 'locality'),
        microMarket: optionalText(formData, 'microMarket'),
        address,
        pinCode,
        mapLocationUrl,
        landmark: optionalText(formData, 'landmark'),
        bedrooms: 0,
        bathrooms: washrooms,
        areaSqFt: Math.round(areaInSqFt),
        totalPropertyArea,
        areaUnit,
        washrooms,
        carpetArea: parsedNumbers.carpetArea,
        builtUpArea: parsedNumbers.builtUpArea,
        superBuiltUpArea: parsedNumbers.superBuiltUpArea,
        landArea: parsedNumbers.landArea,
        floorNumber: parsedNumbers.floorNumber,
        totalFloors: parsedNumbers.totalFloors,
        buildingName: optionalText(formData, 'buildingName'),
        propertyFacing: propertyFacing as (typeof PROPERTY_FACING)[number] | undefined,
        furnishingStatus: furnishingStatus as (typeof FURNISHING_STATUSES)[number] | undefined,
        parkingAvailable: yesNo(formData, 'parkingAvailable'),
        parkingSpaces: parsedNumbers.parkingSpaces,
        powerBackup: yesNo(formData, 'powerBackup'),
        liftAvailable: yesNo(formData, 'liftAvailable'),
        expectedSalePrice,
        expectedRentAmount,
        pricePerSqFt: parsedNumbers.pricePerSqFt,
        securityDeposit: parsedNumbers.securityDeposit,
        maintenanceCharges: parsedNumbers.maintenanceCharges,
        maintenanceFrequency: maintenanceFrequency as
          | (typeof MAINTENANCE_FREQUENCIES)[number]
          | undefined,
        negotiable: yesNo(formData, 'negotiable'),
        availableFrom: optionalText(formData, 'availableFrom'),
        leaseDuration: parsedNumbers.leaseDuration,
        leaseDurationUnit: leaseDurationUnit as (typeof DURATION_UNITS)[number] | undefined,
        lockInPeriod: parsedNumbers.lockInPeriod,
        lockInPeriodUnit: lockInPeriodUnit as (typeof DURATION_UNITS)[number] | undefined,
        escalationClause: parsedNumbers.escalationClause,
        expectedRentalYield: parsedNumbers.expectedRentalYield,
        amenities,
        owner: user.id,
        status: 'pending',
      },
    })

    const [images, videos, documents] = await Promise.all([
      Promise.all(
        imageFiles.map((file, index) =>
          uploadMedia({ file, alt: `${title} property image ${index + 1}`, user }),
        ),
      ),
      Promise.all(
        videoFiles.map((file, index) =>
          uploadMedia({ file, alt: `${title} video tour ${index + 1}`, user }),
        ),
      ),
      Promise.all(
        documentFiles.map((file, index) =>
          uploadMedia({ file, alt: `${title} document ${index + 1}`, user }),
        ),
      ),
    ])

    if (images.length || videos.length || documents.length) {
      await payload.update({
        collection: 'listings',
        id: listing.id,
        overrideAccess: false,
        user,
        data: {
          images: images.map((item) => item.id),
          videos: videos.map((item) => item.id),
          documents: documents.map((item) => item.id),
        },
      })
    }
  } catch {
    return {
      error: 'The property could not be saved. Check the details and media files, then try again.',
    }
  }

  redirect('/seller/properties')
}
