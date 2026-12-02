export type PermissionRequirement = string | string[] | null | undefined

/**
 * 与后端一致的权限匹配：精确、`资源:*`、`*`，只支持整段通配。
 */
export function matchPermission(granted: readonly string[], required: string): boolean {
  if (!required) return true
  return granted.some((item) => {
    if (item === '*') return true
    if (item === required) return true
    if (item.endsWith(':*')) {
      return required.startsWith(item.slice(0, -1))
    }
    return false
  })
}

export function hasAnyPermission(granted: readonly string[], required: readonly string[]): boolean {
  return required.some((code) => matchPermission(granted, code))
}

/**
 * 任一所需权限命中即通过；`null`/空数组表示仅需登录。
 */
export function canAccess(
  isSuperuser: boolean,
  granted: readonly string[],
  required: PermissionRequirement,
): boolean {
  if (!required || (Array.isArray(required) && required.length === 0)) return true
  if (isSuperuser) return true
  const list = Array.isArray(required) ? required : [required]
  return hasAnyPermission(granted, list)
}
