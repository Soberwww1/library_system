import SeatReservationBoard from "@/components/seats/SeatReservationBoard";

export default function SeatMapPage() {
  return (
    <SeatReservationBoard
      title="座位状态总览"
      description="保留原 seat-map 入口，内部复用新的座位预约模块。"
    />
  );
}
