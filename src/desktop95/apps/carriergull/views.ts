import { Courier, CourierSettings, Flight, Setup, openCourier } from './Courier'
import type { AppViews } from '../../shell/views'

export default {
  views: { courier: Courier, setup: Setup, courierSettings: CourierSettings, flight: Flight },
  open: { courier: openCourier },
} satisfies AppViews
