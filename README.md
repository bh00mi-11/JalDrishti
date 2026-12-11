# JalDrishti
### Explainable Water Quality Risk Monitoring for Rural Communities

## Problem Statement

Rural water sources are often tested periodically, leaving gaps during which unexpected changes in water quality may go unnoticed. JalDrishti bridges this gap through continuous monitoring, intelligent risk screening, and accountable response management.

## Understand Through an Example

Imagine a village where families depend on a common borewell for their daily water needs.

If an unusual change occurs in the monitored water parameters, JalDrishti identifies the potential issue and notifies the responsible authority. The issue is investigated, followed up, and independently verified before closure.

This enables early intervention instead of relying entirely on periodic inspections.

## System Architecture

![JalDrishti System Architecture](docs/system-architecture.jpg)

JalDrishti connects field-level sensor acquisition with cloud-based intelligent analysis, a monitoring dashboard, and an automated alert-management workflow. Sensor readings from the ESP32 node are transmitted to the FastAPI backend, persisted in MongoDB, evaluated for anomalies and risk indicators, and surfaced on the React dashboard alongside automated WhatsApp notifications.

## Key Features

- IoT-based water quality monitoring.
- Intelligent anomaly detection.
- Explainable risk assessment.
- Water quality trend analysis and forecasting.
- Automated WhatsApp alerts and escalation.
- Role-based monitoring and response management.
- Multilingual voice assistance.
- Village-level monitoring and visualization.

## Alert and Response System

```mermaid
flowchart LR
    A[Detection] --> B[Notification]
    B --> C[Investigation]
    C --> D[Verification]
    D --> E[Resolution]
```

JalDrishti automatically identifies eligible abnormal measurements, notifies responsible authorities, and maintains an accountable response history. Unresolved or unattended alerts are escalated to the appropriate authority.

## Hardware Components and Connections

- **ESP32 microcontroller**
- **DFRobot Gravity TDS sensor**
- **Analog turbidity sensor**
- **Handheld digital pH meter**

| Component | Connection |
|---|---|
| TDS analog output | GPIO32 |
| TDS power | 3.3V |
| TDS ground | GND |
| Turbidity analog output | GPIO34 through voltage divider |
| Turbidity power | 5V |
| Turbidity ground | GND |
| pH meter | Independent handheld measurement |

All connected sensors share a common ground (`GND`). The handheld digital pH meter is operated independently and its readings are entered manually.

## Technology Stack

ESP32, Arduino, Python, FastAPI, React, MongoDB, Machine Learning, SHAP, and Twilio WhatsApp.

## Project Scope

JalDrishti is a preliminary water quality risk-monitoring prototype designed to support timely investigation and responsible decision-making. It does not replace calibrated laboratory testing or certify drinking-water safety.
