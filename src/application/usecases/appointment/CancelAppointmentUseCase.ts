import { IAppointmentRepository } from "@domain/interfaces/IAppointmentRepository";
import { AppointmentStatus } from "@domain/enums/AppointmentStatus";
import { AppError } from "@common/AppError";
import { StatusCode } from "@common/enums";
import { IEventBus } from "@application/interfaces/IEventBus";
import { CancelAppointmentEvent } from "@domain/events/CancelAppointmentEvent";
import { ICreateNotificationUseCase } from "@application/interfaces/notification/ICreateNotificationUseCase";
import { NotificationType } from "@domain/enums/NotificationType";
import { IDoctorRepository } from "@domain/interfaces/IDoctorRepository";
import { IUserRepository } from "@domain/interfaces/IUserRepository";
import { IWalletRepository } from "@domain/interfaces/IWalletRepository";

export class CancelAppointmentUseCase {
  constructor(
    private readonly appointmentRepo: IAppointmentRepository,
    private readonly eventBus: IEventBus,
    private readonly createNotificationUseCase: ICreateNotificationUseCase,
    private readonly doctorRepo: IDoctorRepository,
    private readonly userRepo: IUserRepository,
    private readonly walletRepo:IWalletRepository
  ) {}

  async execute(dto: {
  appointmentId: string;
  reason?: string;
  doctorId?: string;
}): Promise<void> {
    const appointment = await this.appointmentRepo.findById(dto.appointmentId)

    if (!appointment) {
      throw new AppError("Appointment not found", StatusCode.NOT_FOUND);
    }
    console.log("canceldto",dto);
    console.log("dto.reason");
    console.log(dto.doctorId);
    console.log(appointment.getDoctorId());

    // if (dto.doctorId && appointment.getDoctorId() !== dto.doctorId) {
    //     throw new AppError("Not authorized to cancel this appointment", StatusCode.FORBIDDEN);
    // }
    if (dto.doctorId) {
  const doctor = await this.doctorRepo.findByUserId(dto.doctorId);

  if (!doctor || doctor.getId() !== appointment.getDoctorId()) {
    throw new AppError(
      "Not authorized to cancel this appointment",
      StatusCode.FORBIDDEN
    );
  }
}

    // Doctor can only cancel confirmed appointments
    if (dto.doctorId && appointment.getStatus() !== AppointmentStatus.CONFIRMED && appointment.getStatus() !== AppointmentStatus.RESCHEDULED) {
      throw new AppError(`Cannot cancel an appointment that is currently ${appointment.getStatus()}`, StatusCode.BAD_REQUEST);
    }

    // automated failure/expiry happen for pending
    if (!dto.doctorId && appointment.getStatus() !== AppointmentStatus.PAYMENT_PENDING) {
        throw new AppError(` cannot auto-cancel a ${appointment.getStatus()} appointment`, StatusCode.BAD_REQUEST);
    }

    if (dto.reason === "EXPIRED" || dto.reason === "FAILED") {
      appointment.expire();
    } else {
      appointment.cancel();
    }

    await this.appointmentRepo.save(appointment);
    await this.eventBus.publish(
      new CancelAppointmentEvent(
        appointment.getId(),
        appointment.getPatientId(),
        appointment.getDoctorId(),
        appointment.getDate(),
        appointment.getStartTime(),
        appointment.getEndTime(),
        appointment.getStatus(),
     (dto.reason || "CANCELLED") as
      "EXPIRED" | "FAILED" | "CANCELLED"
      )
    );

    // Only notify if cancelled by doctor 
    if (dto.doctorId && dto.reason === "CANCELLED") {
      const doctor = await this.doctorRepo.findById(appointment.getDoctorId());
      const patient = await this.userRepo.findById(appointment.getPatientId());
      
      const doctorUser = doctor ? await this.userRepo.findById(doctor.getUserId()) : null;
      const doctorName = doctorUser ? doctorUser.getName() : "your doctor";
      const patientName = patient ? patient.getName() : "the patient";

      // NOTIFY PATIENT
      await this.createNotificationUseCase.execute({
        userId: appointment.getPatientId(),
        title: "Appointment Cancelled",
        message: `Your appointment with Dr. ${doctorName} on ${appointment.getDate()} at ${appointment.getStartTime()} has been cancelled by the doctor`,
        type: NotificationType.APPOINTMENT_CANCELLED
      });

      // NOTIFY DOCTOR
      await this.createNotificationUseCase.execute({
        userId: doctorUser?.getId() || appointment.getDoctorId(),
        title: "Appointment Cancelled",
        message: `You have cancelled the appointment with ${patientName}`,
        type: NotificationType.APPOINTMENT_CANCELLED
      });
    }
  }
}

