const mongoose = require('mongoose');

const maintenanceTicketSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please provide work order title'],
    trim: true
  },
  category: {
    type: String,
    enum: ['electrical', 'plumbing', 'furniture', 'it_hardware', 'laboratory', 'civil_works', 'security_equipment', 'other'],
    default: 'electrical'
  },
  location: {
    type: String,
    required: [true, 'Please provide room or facility location (e.g. Science Lab 2, Room 104)'],
    trim: true
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'emergency'],
    default: 'medium'
  },
  description: {
    type: String,
    trim: true
  },
  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reporterName: {
    type: String,
    trim: true
  },
  assignedTechnician: {
    type: String,
    trim: true
  },
  technicianContact: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['reported', 'assigned', 'in_progress', 'completed', 'cancelled'],
    default: 'reported'
  },
  estimatedCost: {
    type: Number,
    default: 0
  },
  actualCost: {
    type: Number,
    default: 0
  },
  completionDate: {
    type: Date
  },
  resolutionNotes: {
    type: String,
    trim: true
  },
  franchise: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Franchise',
    required: true
  }
}, { timestamps: true });

maintenanceTicketSchema.index({ franchise: 1, status: 1 });
maintenanceTicketSchema.index({ franchise: 1, priority: 1 });

module.exports = mongoose.model('MaintenanceTicket', maintenanceTicketSchema);
