import {
  Building2Icon,
  FactoryIcon,
  HotelIcon,
  LandPlotIcon,
  LaptopIcon,
  StoreIcon,
  WarehouseIcon,
  CarIcon,
  type LucideIcon,
} from "lucide-react"

import type { Category } from "@/lib/types"

export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  office: Building2Icon,
  retail: StoreIcon,
  warehouse: WarehouseIcon,
  industrial: FactoryIcon,
  land: LandPlotIcon,
  coworking: LaptopIcon,
  showroom: CarIcon,
  hospitality: HotelIcon,
}

export function CategoryIcon({
  category,
  className,
}: {
  category: Category
  className?: string
}) {
  const Icon = CATEGORY_ICONS[category]
  return <Icon className={className} />
}
