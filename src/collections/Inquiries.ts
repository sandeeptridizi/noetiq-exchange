import type { Access, CollectionBeforeValidateHook, CollectionConfig, Where } from 'payload'

type AppUser = {
  id: string | number
  collection?: string
  role?: 'buyer' | 'seller' | 'super-admin'
}

const appUser = (value: unknown) => value as AppUser | undefined

const inquiryRead: Access = ({ req }) => {
  const user = appUser(req.user)
  if (user?.collection !== 'users') return false
  if (user.role === 'super-admin') return true
  if (user.role === 'seller') {
    const sellerInquiries: Where = { 'listing.owner': { equals: user.id } }
    return sellerInquiries
  }
  const buyerInquiries: Where = { buyer: { equals: user.id } }
  return buyerInquiries
}

const inquiryUpdate: Access = ({ req }) => {
  const user = appUser(req.user)
  if (user?.collection !== 'users') return false
  if (user.role === 'super-admin') return true
  if (user.role === 'seller') return { 'listing.owner': { equals: user.id } } satisfies Where
  return false
}

const setBuyer: CollectionBeforeValidateHook = ({ data, operation, req }) => {
  const user = appUser(req.user)
  if (data && operation === 'create' && user?.collection === 'users') {
    data.buyer = user.id
    data.status = 'new'
  }
  return data
}

export const Inquiries: CollectionConfig = {
  slug: 'inquiries',
  admin: {
    group: 'Marketplace',
    useAsTitle: 'subject',
    defaultColumns: ['subject', 'listing', 'buyer', 'status', 'createdAt'],
  },
  access: {
    create: ({ req }) => {
      const user = appUser(req.user)
      return user?.collection === 'users' && user.role === 'buyer'
    },
    read: inquiryRead,
    update: inquiryUpdate,
    delete: ({ req }) => appUser(req.user)?.role === 'super-admin',
  },
  hooks: {
    beforeValidate: [setBuyer],
  },
  fields: [
    { name: 'subject', type: 'text', required: true },
    { name: 'message', type: 'textarea', required: true },
    { name: 'listing', type: 'relationship', relationTo: 'listings', required: true, index: true },
    {
      name: 'buyer',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      access: {
        create: () => false,
        update: () => false,
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'new',
      options: ['new', 'contacted', 'closed'],
      access: {
        create: () => false,
      },
    },
  ],
  timestamps: true,
}
