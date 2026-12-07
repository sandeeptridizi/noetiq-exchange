import type { Access, CollectionBeforeValidateHook, CollectionConfig, Where } from 'payload'
import { revalidateTag } from 'next/cache'
import {
  AREA_UNITS,
  COMMERCIAL_AMENITIES,
  COMMERCIAL_CATEGORIES,
  DURATION_UNITS,
  FURNISHING_STATUSES,
  LISTING_TYPES,
  MAINTENANCE_FREQUENCIES,
  OWNERSHIP_TYPES,
  PROPERTY_AVAILABILITY,
  PROPERTY_CONDITIONS,
  PROPERTY_FACING,
} from '@/lib/commercial-property'

type AppUser = {
  id: string | number
  collection?: string
  role?: 'buyer' | 'seller' | 'super-admin'
}

const appUser = (value: unknown) => value as AppUser | undefined

const canCreateListing: Access = ({ req }) => {
  const user = appUser(req.user)
  return user?.collection === 'users' && ['seller', 'super-admin'].includes(user.role ?? '')
}

const canManageListing: Access = ({ req }) => {
  const user = appUser(req.user)
  if (user?.collection !== 'users') return false
  if (user.role === 'super-admin') return true
  if (user.role !== 'seller') return false
  return { owner: { equals: user.id } } satisfies Where
}

const listingRead: Access = ({ req }) => {
  const user = appUser(req.user)
  if (user?.collection === 'users' && user.role === 'super-admin') return true
  if (user?.collection === 'users' && user.role === 'seller') {
    const sellerVisibility: Where = {
      or: [{ status: { equals: 'active' } }, { owner: { equals: user.id } }],
    }
    return sellerVisibility
  }
  return { status: { equals: 'active' } } satisfies Where
}

const setListingOwner: CollectionBeforeValidateHook = ({ data, operation, req }) => {
  const user = appUser(req.user)
  if (
    data &&
    operation === 'create' &&
    user?.collection === 'users' &&
    user.role !== 'super-admin'
  ) {
    data.owner = user.id
    data.status = 'pending'
  }
  return data
}

export const Listings: CollectionConfig = {
  slug: 'listings',
  admin: {
    group: 'Marketplace',
    useAsTitle: 'title',
    defaultColumns: ['title', 'city', 'price', 'status', 'owner'],
  },
  access: {
    create: canCreateListing,
    read: listingRead,
    update: canManageListing,
    delete: canManageListing,
  },
  hooks: {
    beforeValidate: [setListingOwner],
    afterChange: [
      ({ doc, previousDoc }) => {
        revalidateTag('public-listings', 'max')
        if (previousDoc?.slug) revalidateTag(`public-listing:${previousDoc.slug}`, 'max')
        if (doc.slug) revalidateTag(`public-listing:${doc.slug}`, 'max')
      },
    ],
    afterDelete: [
      ({ doc }) => {
        revalidateTag('public-listings', 'max')
        if (doc.slug) revalidateTag(`public-listing:${doc.slug}`, 'max')
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'slug', useAsSlug: 'title' },
    { name: 'description', type: 'textarea', required: true },
    {
      name: 'propertyType',
      type: 'select',
      required: true,
      options: ['Apartment', 'Villa', 'Townhouse', 'Penthouse', 'Land', ...COMMERCIAL_CATEGORIES],
    },
    { name: 'propertySubcategory', type: 'text' },
    { name: 'listingType', type: 'select', options: [...LISTING_TYPES], index: true },
    { name: 'availability', type: 'select', options: [...PROPERTY_AVAILABILITY] },
    { name: 'condition', type: 'select', options: [...PROPERTY_CONDITIONS] },
    { name: 'ownershipType', type: 'select', options: [...OWNERSHIP_TYPES] },
    { name: 'price', type: 'number', required: true, min: 0, index: true },
    { name: 'city', type: 'text', required: true, index: true },
    { name: 'address', type: 'text', required: true },
    { name: 'country', type: 'text', defaultValue: 'India' },
    { name: 'state', type: 'text', index: true },
    { name: 'locality', type: 'text', index: true },
    { name: 'microMarket', type: 'text' },
    { name: 'pinCode', type: 'text' },
    { name: 'mapLocationUrl', type: 'text' },
    { name: 'landmark', type: 'text' },
    { name: 'bedrooms', type: 'number', required: true, min: 0 },
    { name: 'bathrooms', type: 'number', required: true, min: 0 },
    { name: 'areaSqFt', type: 'number', required: true, min: 1 },
    { name: 'totalPropertyArea', type: 'number', min: 0 },
    { name: 'carpetArea', type: 'number', min: 0 },
    { name: 'builtUpArea', type: 'number', min: 0 },
    { name: 'superBuiltUpArea', type: 'number', min: 0 },
    { name: 'landArea', type: 'number', min: 0 },
    { name: 'areaUnit', type: 'select', options: [...AREA_UNITS] },
    { name: 'floorNumber', type: 'number', min: 0 },
    { name: 'totalFloors', type: 'number', min: 0 },
    { name: 'buildingName', type: 'text' },
    { name: 'propertyFacing', type: 'select', options: [...PROPERTY_FACING] },
    { name: 'furnishingStatus', type: 'select', options: [...FURNISHING_STATUSES] },
    { name: 'parkingAvailable', type: 'checkbox', defaultValue: false },
    { name: 'parkingSpaces', type: 'number', min: 0 },
    { name: 'washrooms', type: 'number', min: 0 },
    { name: 'powerBackup', type: 'checkbox', defaultValue: false },
    { name: 'liftAvailable', type: 'checkbox', defaultValue: false },
    { name: 'expectedSalePrice', type: 'number', min: 0 },
    { name: 'expectedRentAmount', type: 'number', min: 0 },
    { name: 'pricePerSqFt', type: 'number', min: 0 },
    { name: 'securityDeposit', type: 'number', min: 0 },
    { name: 'maintenanceCharges', type: 'number', min: 0 },
    {
      name: 'maintenanceFrequency',
      type: 'select',
      options: [...MAINTENANCE_FREQUENCIES],
    },
    { name: 'negotiable', type: 'checkbox', defaultValue: false },
    { name: 'availableFrom', type: 'date' },
    { name: 'leaseDuration', type: 'number', min: 0 },
    { name: 'leaseDurationUnit', type: 'select', options: [...DURATION_UNITS] },
    { name: 'lockInPeriod', type: 'number', min: 0 },
    { name: 'lockInPeriodUnit', type: 'select', options: [...DURATION_UNITS] },
    { name: 'escalationClause', type: 'number', min: 0 },
    { name: 'expectedRentalYield', type: 'number', min: 0 },
    {
      name: 'amenities',
      type: 'select',
      hasMany: true,
      options: [...COMMERCIAL_AMENITIES],
    },
    {
      name: 'images',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
    },
    {
      name: 'videos',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
    },
    {
      name: 'documents',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
    },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      admin: { position: 'sidebar' },
      access: {
        create: ({ req }) => appUser(req.user)?.role === 'super-admin',
        update: ({ req }) => appUser(req.user)?.role === 'super-admin',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      index: true,
      admin: { position: 'sidebar' },
      options: [
        { label: 'Pending Review', value: 'pending' },
        { label: 'Active', value: 'active' },
        { label: 'Sold', value: 'sold' },
        { label: 'Rejected', value: 'rejected' },
      ],
      access: {
        create: ({ req }) => appUser(req.user)?.role === 'super-admin',
        update: ({ req }) => appUser(req.user)?.role === 'super-admin',
      },
    },
    { name: 'featured', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
  ],
  timestamps: true,
}
