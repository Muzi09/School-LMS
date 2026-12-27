import { useEffect, useState } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/layout/AppSidebar"
import { AppHeader } from "@/components/layout/AppHeader"

export function AppLayout() {
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const liveTimetable = location.pathname.replace(/\/$/, "") === "/timetable" &&
    params.get("perspective") === "live-dashboard" && params.get("mode") !== "draft"
  const isChat = location.pathname.startsWith("/chat")
  const [chatViewport, setChatViewport] = useState(null)

  useEffect(() => {
    if (!isChat) return
    const updateViewport = () => {
      if (window.innerWidth >= 768) {
        setChatViewport(null)
        return
      }
      const height = Math.round(window.visualViewport?.height ?? window.innerHeight)
      const offsetTop = Math.round(window.visualViewport?.offsetTop ?? 0)
      setChatViewport((current) => current?.height === height && current.offsetTop === offsetTop
        ? current
        : { height, offsetTop })
    }
    updateViewport()
    window.addEventListener("resize", updateViewport)
    window.visualViewport?.addEventListener("resize", updateViewport)
    window.visualViewport?.addEventListener("scroll", updateViewport)
    return () => {
      window.removeEventListener("resize", updateViewport)
      window.visualViewport?.removeEventListener("resize", updateViewport)
      window.visualViewport?.removeEventListener("scroll", updateViewport)
    }
  }, [isChat])

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen w-full bg-background text-foreground">
        <AppSidebar />
        <SidebarInset
          style={isChat && chatViewport ? { height: chatViewport.height, transform: `translateY(${chatViewport.offsetTop}px)` } : undefined}
          className={`flex flex-col flex-1 min-w-0 bg-background ${
            isChat ? "h-screen overflow-hidden" : liveTimetable ? "h-dvh overflow-hidden" : ""
          }`}
        >
          <AppHeader />
          {isChat ? (
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-background">
              <Outlet />
            </div>
          ) : (
            <main className="min-h-0 flex-1 overflow-y-auto workspacePage bg-muted/20 [scrollbar-gutter:stable]">
              <div className={liveTimetable ? "h-full w-full" : "w-full"}>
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
