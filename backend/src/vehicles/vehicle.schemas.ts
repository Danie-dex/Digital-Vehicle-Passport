import { z } from 'zod'

const currentYear = new Date().getFullYear()

export const vinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'VIN must be 17 characters and cannot contain I, O, or Q.')

const optionalVehicleDetails = {
  modelYear: z.number().int().min(1886).max(currentYear + 1).nullable().optional(),
  bodyType: z.string().trim().min(1).max(80).nullable().optional(),
  color: z.string().trim().min(1).max(80).nullable().optional(),
  registrationNumber: z.string().trim().min(1).max(80).nullable().optional(),
  engineNumber: z.string().trim().min(1).max(100).nullable().optional(),
}

export const createVehicleSchema = z
  .object({
    vin: vinSchema,
    make: z.string().trim().min(1).max(100),
    model: z.string().trim().min(1).max(100),
    ...optionalVehicleDetails,
  })
  .strict()

export const updateVehicleSchema = z
  .object({
    make: z.string().trim().min(1).max(100).optional(),
    model: z.string().trim().min(1).max(100).optional(),
    ...optionalVehicleDetails,
  })
  .strict()
  .refine((details) => Object.keys(details).length > 0)

export const vehicleIdParamsSchema = z.object({
  vehicleId: z.uuid(),
})

export const vehicleListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
})

export const passportTokenParamsSchema = z.object({
  token: z.uuid(),
})

export const publicVinParamsSchema = z.object({
  vin: vinSchema,
})
