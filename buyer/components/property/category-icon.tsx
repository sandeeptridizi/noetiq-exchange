import {
  TbBuildings,
  TbBuildingFactory2,
  TbBuildingSkyscraper,
  TbMap2,
  TbDeviceLaptop,
  TbBuildingStore,
  TbBuildingWarehouse,
  TbCar,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import type { Category } from "@/lib/types"

export const CATEGORY_ICONS: Record<Category, IconType> = {
  office: TbBuildings,
  retail: TbBuildingStore,
  warehouse: TbBuildingWarehouse,
  industrial: TbBuildingFactory2,
  land: TbMap2,
  coworking: TbDeviceLaptop,
  showroom: TbCar,
  hospitality: TbBuildingSkyscraper,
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
