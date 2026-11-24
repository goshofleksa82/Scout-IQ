from datetime import date,datetime
from typing import Literal
from pydantic import BaseModel,ConfigDict,Field,model_validator


class ReportValues(BaseModel):
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)
    title:str=Field(min_length=1,max_length=150)
    observed_on:date|None=None
    context:str=Field(default='',max_length=1000)
    technical:str=Field(default='',max_length=4000)
    tactical:str=Field(default='',max_length=4000)
    physical:str=Field(default='',max_length=4000)
    mental:str=Field(default='',max_length=4000)
    summary:str=Field(default='',max_length=4000)
    recommendation:Literal['observe','follow_up','shortlist','not_now']='observe'


class ReportCreate(ReportValues):
    player_id: int | None = Field(default=None, ge=1)
    prospect_id: int | None = Field(default=None, ge=1)

    @model_validator(mode="after")
    def exactly_one_subject(self):
        if (self.player_id is None) == (self.prospect_id is None):
            raise ValueError("Select one catalogue player or one private prospect")
        return self


class ReportEdit(ReportValues):
    expected_version:int=Field(ge=1)


class ReportResponse(ReportValues):
    model_config=ConfigDict(from_attributes=True)
    id:int
    player_id: int | None
    prospect_id: int | None
    subject_snapshot: dict | None = None
    author_id:int
    version:int
    created_at:datetime
    updated_at:datetime
