# models.py
# In a standard FastAPI app with an ORM like SQLAlchemy, this file would contain the database models.
# Since we are using MongoDB with motor (an ODM-less approach for this simple schema),
# the Pydantic schemas in `schemas.py` are sufficient for data validation and representation.
# This file is kept here for architectural completeness and future expansion.

from schemas import SensorReadingBase, SensorReadingCreate, SensorReadingResponse
