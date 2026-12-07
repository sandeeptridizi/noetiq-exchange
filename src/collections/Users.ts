import type { CollectionBeforeValidateHook, CollectionConfig } from 'payload'

const normalizePublicRole: CollectionBeforeValidateHook = ({ data, operation, req }) => {
  if (operation === 'create' && req.user?.collection !== 'admins' && data?.role === 'super-admin') {
    data.role = 'buyer'
  }
  return data
}

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: {
    group: 'Marketplace',
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role', 'status'],
  },
  access: {
    create: () => true,
    read: ({ req }) => {
      if (req.user?.collection === 'admins') return true
      if (req.user?.collection === 'users' && req.user.role === 'super-admin') return true
      if (req.user?.collection === 'users') return { id: { equals: req.user.id } }
      return false
    },
    update: ({ req }) => {
      if (req.user?.collection === 'admins') return true
      if (req.user?.collection === 'users') return { id: { equals: req.user.id } }
      return false
    },
    delete: ({ req }) => req.user?.collection === 'admins',
  },
  hooks: {
    beforeValidate: [normalizePublicRole],
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'buyer',
      saveToJWT: true,
      options: [
        { label: 'Buyer', value: 'buyer' },
        { label: 'Seller', value: 'seller' },
        { label: 'Super Admin', value: 'super-admin' },
      ],
      access: {
        update: ({ req }) => req.user?.collection === 'admins',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      saveToJWT: true,
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Suspended', value: 'suspended' },
      ],
      access: {
        create: ({ req }) => req.user?.collection === 'admins',
        update: ({ req }) => req.user?.collection === 'admins',
      },
    },
    { name: 'phone', type: 'text' },
    { name: 'company', type: 'text' },
  ],
  timestamps: true,
}
