import { ICreateAppointmentUseCase } from "@application/interfaces/appointment/ICreateAppointmentUseCase";
import { IAppointmentRepository } from "@domain/interfaces/IAppointmentRepository";
import { Appointment } from "@domain/entities/Appointment";
import { CreateAppointmentDTO } from "../../dtos/appointment/CreateAppointmentDTO";
import { CreateAppointmentResponseDTO } from "../../dtos/appointment/CreateAppointmentResponseDTO";
import { AppointmentMapper } from "../../mappers/AppointmentMapper";
import { Types } from "mongoose";
import { AppError } from "@common/AppError";
import { StatusCode } from "@common/enums";
import { IDoctorRepository } from "@domain/interfaces/IDoctorRepository";

import { ICreateNotificationUseCase } from "@application/interfaces/notification/ICreateNotificationUseCase";
import { NotificationType } from "@domain/enums/NotificationType";

export class CreateAppointmentUseCase implements ICreateAppointmentUseCase {
  constructor(
    private readonly appointmentRepo: IAppointmentRepository,
    private readonly doctorRepo: IDoctorRepository,
    private readonly createNotificationUseCase: ICreateNotificationUseCase
  ) {}

  async execute(dto: CreateAppointmentDTO): Promise<CreateAppointmentResponseDTO> {
    const { doctorId, patientId, slotId } = dto;

    const { doctorId: slotDoctorId, date, startTime, endTime } = 
      AppointmentMapper.parseSlotId(slotId);
   

    if (slotDoctorId !== doctorId) {
      throw new AppError("Invalid slot data: doctor mismatch", StatusCode.BAD_REQUEST);
    }
    let doctor = await this.doctorRepo.findById(doctorId);
    // let specialization=await this.appointmentRepo.findSpecializationCount(patientId);
    // if(specialization>2){
    //   throw new AppError("not possible to include more than ")
    // }
    if (!doctor) {
      doctor = await this.doctorRepo.findByUserId(doctorId);
    }

    if (!doctor) {
      console.warn(`[CreateAppointment] Doctor not found with identifier: ${doctorId}`);
      throw new AppError("Doctor not found", StatusCode.NOT_FOUND);
    }

    const conflict = await this.appointmentRepo.existsOverlappingSlot(
      doctor.getId(),
      date,
      startTime,
      endTime
    );

    if (conflict) {
      throw new AppError("Slot already booked", StatusCode.CONFLICT);
    }
const appointmentId =
  new Types.ObjectId().toHexString();

const bookingId =
  `MC-${Date.now().toString().slice(-6)}`;
    const appointment = Appointment.createPending(
      appointmentId,
      bookingId,
      doctor.getId(),
      patientId,
      date,
      startTime,
      endTime,
      doctor.getConsultationFee()
    );

    await this.appointmentRepo.save(appointment);
    

    await this.createNotificationUseCase.execute({
      userId: doctor.getUserId(),
      title: "New Appointment Request",
      message: `You have a new appointment on ${appointment.getDate()} at ${appointment.getStartTime()}`,
      type: NotificationType.APPOINTMENT
    });

    return AppointmentMapper.toResponseDTO(appointment);
  }
}