import { useEffect, useState } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/layout/AppSidebar"
import { AppHeader } from "@/components/layout/AppHeader"

export function AppLayout() {
  const location = useLocation()
  const isChat = location.pathname.startsWith("/chat")
  const [chatViewportHeight, setChatViewportHeight] = useState(null)

  useEffect(() => {
    if (!isChat) return
    const updateHeight = () => {
      setChatViewportHeight(window.innerWidth < 768
        ? Math.round(window.visualViewport?.height ?? window.innerHeight)
        : null)
    }
    updateHeight()
    window.addEventListener("resize", updateHeight)
    window.visualViewport?.addEventListener("resize", updateHeight)
    return () => {
      window.removeEventListener("resize", updateHeight)
      window.visualViewport?.removeEventListener("resize", updateHeight)
    }
  }, [isChat])

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen w-full bg-background text-foreground">
        <AppSidebar />
        <SidebarInset
          style={isChat && chatViewportHeight ? { height: chatViewportHeight } : undefined}
          className={`flex flex-col flex-1 min-w-0 bg-background ${
            isChat ? "h-screen overflow-hidden" : ""
          }`}
        >
          <AppHeader />
          {isChat ? (
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-background">
              <Outlet />
            </div>
          ) : (
            <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-muted/20 [scrollbar-gutter:stable]">
              <div className="w-full">
                <Outlet />
              </div>
            </main>
          )}
        </SidebarInset>
      </div>
    </SidebarProvider>
  )
}
export default AppLayout
