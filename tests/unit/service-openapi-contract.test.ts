import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { z } from 'zod'
import {
  adminTableSchema, tableRequestSchema, globalTableQrResponseSchema,
  tableResolutionResponseSchema, tableQrMappingRequestSchema,
  tableQrMappingsResponseSchema, publicMenuResponseSchema
} from '../../packages/backend-contract/src/schemas'

const spec = JSON.parse(readFileSync(new URL('../../service/docs/service-api-openapi.json', import.meta.url), 'utf8'))
type Schema = { $ref?: string; anyOf?: Schema[]; type?: string | string[]; properties?: Record<string, Schema>; required?: string[]; items?: Schema }

// Check nested field/required/nullability parity against the actual runtime contracts.
function checkShape(runtime: z.ZodTypeAny, documented: Schema) {
  if (documented.$ref) documented = spec.components.schemas[documented.$ref.split('/').at(-1)!]
  if (runtime instanceof z.ZodEffects) return checkShape(runtime.innerType(), documented)
  if (runtime instanceof z.ZodOptional) return checkShape(runtime.unwrap(), documented)
  if (runtime instanceof z.ZodNullable) {
    expect(documented.anyOf?.some(value => value.type === 'null') || documented.type?.includes('null')).toBe(true)
    return checkShape(runtime.unwrap(), documented.anyOf?.find(value => value.type !== 'null') ?? documented)
  }
  if (runtime instanceof z.ZodObject) {
    expect(Object.keys(documented.properties ?? {}).sort()).toEqual(Object.keys(runtime.shape).sort())
    expect([...(documented.required ?? [])].sort()).toEqual(Object.entries(runtime.shape).filter(([,value]) => !(value as z.ZodTypeAny).isOptional()).map(([key]) => key).sort())
    for (const [key,value] of Object.entries(runtime.shape)) checkShape(value as z.ZodTypeAny, documented.properties![key])
  }
  if (runtime instanceof z.ZodArray) checkShape(runtime.element, documented.items!)
}

describe('served OpenAPI contracts', () => {
  test('table and public QR/menu schemas match runtime fields', () => {
    for (const [name,runtime] of Object.entries({ AdminTable:adminTableSchema, TableRequest:tableRequestSchema,
      GlobalTableQrResponse:globalTableQrResponseSchema, TableResolutionResponse:tableResolutionResponseSchema,
      TableQrMappingRequest:tableQrMappingRequestSchema, TableQrMappingsResponse:tableQrMappingsResponseSchema,
      PublicMenuResponse:publicMenuResponseSchema })) checkShape(runtime,spec.components.schemas[name])
  })

  test('new public and management operations have explicit security and responses', () => {
    for (const path of ['/q/{token}/resolve','/c/{cafeSlug}/tables/{code}/resolve','/c/{cafeSlug}/menu']) {
      expect(spec.paths[path].get.security).toEqual([])
      expect(spec.paths[path].get.responses['200']).toBeDefined()
      expect(spec.paths[path].get.responses['404']).toBeDefined()
    }
    for (const [path,method] of [
      ['/admin/tables/{tableId}/qr-mappings','get'], ['/admin/tables/{tableId}/qr-mappings','post'],
      ['/admin/tables/{tableId}/qr-mappings/{token}','delete']
    ]) {
      expect(spec.paths[path][method].security).toEqual([{AdminBearer:[]}])
      expect(spec.paths[path][method].parameters).toContainEqual({$ref:'#/components/parameters/CafeIdHeader'})
    }
    expect(spec.paths['/q/{token}/resolve'].get.responses['429']).toBeUndefined()
  })

  test('all local references resolve', () => {
    function visit(value: unknown) {
      if (!value || typeof value !== 'object') return
      for (const [key,child] of Object.entries(value)) {
        if (key === '$ref' && typeof child === 'string' && child.startsWith('#/')) {
          const resolved = child.slice(2).split('/').reduce((current,part) => current?.[part.replace(/~1/g,'/').replace(/~0/g,'~')],spec)
          expect(resolved,child).toBeDefined()
        } else visit(child)
      }
    }
    visit(spec)
  })
})
