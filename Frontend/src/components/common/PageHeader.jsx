import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function PageHeader({
  title,
  context = null,
  onRefresh = undefined,
  isRefreshing = false,
  onCreate = undefined,
  createLabel = "Create",
  createIcon: CreateIcon = undefined,
  actions = null,
  children = null,
}) {
  return (
    <header className="workspaceHeader">
      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-[12px] gap-y-1">
        <h1 className="flex min-h-[36px] items-center text-[20px] leading-[28px] font-semibold tracking-tight text-foreground">{title}</h1>
        {context}
      </div>
      {(onRefresh || actions || onCreate) && (
        <div className="ml-auto flex max-w-full flex-wrap items-center gap-2">
          {onRefresh && (
            <Button variant="outline" onPress={onRefresh} isDisabled={isRefreshing}>
              <RefreshCw className={cn("size-4", isRefreshing && "animate-spin")} />
              Refresh
            </Button>
          )}
          {onCreate && (
            <Button onPress={onCreate}>
              {CreateIcon && <CreateIcon className="size-4" />}
              {createLabel}
            </Button>
          )}
          {actions}
        </div>
      )}
      {children}
    </header>
  )
}

export default PageHeader
