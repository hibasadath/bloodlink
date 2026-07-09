import os
import json
import time
from datetime import datetime
from bson import ObjectId
import pymongo
from backend import config

# Helper to serialize ObjectId and datetime to JSON-safe dictionary
def db_serialize(data):
    if data is None:
        return None
    if isinstance(data, list):
        return [db_serialize(item) for item in data]
    if isinstance(data, dict):
        new_data = {}
        for k, v in data.items():
            if isinstance(v, ObjectId):
                new_data[k] = str(v)
            elif isinstance(v, datetime):
                new_data[k] = v.isoformat()
            else:
                new_data[k] = db_serialize(v)
        return new_data
    return data

# Class MockDB represents the json-based fallback database
class MockDB:
    def __init__(self, filepath="db_mock.json"):
        self.filepath = filepath
        self.data = self._load()
        self._seed_default_data()

    def _load(self):
        if os.path.exists(self.filepath):
            try:
                with open(self.filepath, "r") as f:
                    return json.load(f)
            except Exception:
                pass
        return {
            "users": [],
            "donors": [],
            "hospitals": [],
            "blood_banks": [],
            "blood_inventory": [],
            "blood_requests": [],
            "donations": [],
            "notifications": [],
            "ai_predictions": []
        }

    def _save(self):
        try:
            with open(self.filepath, "w") as f:
                json.dump(self.data, f, indent=2)
        except Exception as e:
            print(f"Error saving MockDB: {e}")

    def _seed_default_data(self):
        # Update or seed default admin user to match config
        admin_exists = False
        if "users" in self.data:
            for u in self.data["users"]:
                if u.get("role") == "admin":
                    import bcrypt
                    hashed = bcrypt.hashpw(config.ADMIN_PASSWORD.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
                    u["email"] = config.ADMIN_EMAIL
                    u["password"] = hashed
                    admin_exists = True
                    break
        else:
            self.data["users"] = []

        if not admin_exists:
            import bcrypt
            hashed = bcrypt.hashpw(config.ADMIN_PASSWORD.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
            admin_user = {
                "_id": os.urandom(12).hex(),
                "full_name": "System Administrator",
                "email": config.ADMIN_EMAIL,
                "phone_number": "1234567890",
                "password": hashed,
                "role": "admin",
                "account_status": "active",
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat()
            }
            self.data["users"].append(admin_user)
            
            # Seed some initial blood inventory
            groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
            for grp in groups:
                self.data["blood_inventory"].append({
                    "_id": os.urandom(12).hex(),
                    "blood_group": grp,
                    "available_units": 15 if "+" in grp else 5,
                    "reserved_units": 0,
                    "expiry_date": (datetime.utcnow().replace(year=datetime.utcnow().year + 1)).isoformat(),
                    "last_updated": datetime.utcnow().isoformat()
                })
            
            # Seed a sample hospital and donor for testing
            hosp_pwd = bcrypt.hashpw("hospital123".encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
            hosp_user_id = os.urandom(12).hex()
            self.data["users"].append({
                "_id": hosp_user_id,
                "full_name": "City General Hospital",
                "email": "info@cityhospital.org",
                "phone_number": "9876543210",
                "password": hosp_pwd,
                "role": "hospital",
                "account_status": "active",
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat()
            })
            self.data["hospitals"].append({
                "_id": os.urandom(12).hex(),
                "user_id": hosp_user_id,
                "hospital_name": "City General Hospital",
                "address": "123 Healthcare Blvd, Medical District",
                "city": "Metropolis",
                "state": "StateX",
                "pincode": "123456",
                "contact_number": "9876543210"
            })

            donor_pwd = bcrypt.hashpw("donor123".encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
            donor_user_id = os.urandom(12).hex()
            self.data["users"].append({
                "_id": donor_user_id,
                "full_name": "John Doe",
                "email": "john.doe@gmail.com",
                "phone_number": "9998887776",
                "password": donor_pwd,
                "role": "donor",
                "account_status": "active",
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat()
            })
            self.data["donors"].append({
                "_id": os.urandom(12).hex(),
                "user_id": donor_user_id,
                "blood_group": "O+",
                "dob": "1990-05-15",
                "gender": "male",
                "weight": 75,
                "address": "456 Green Street",
                "city": "Metropolis",
                "state": "StateX",
                "pincode": "123456",
                "latitude": 40.7128,
                "longitude": -74.0060,
                "last_donation_date": (datetime.utcnow().replace(month=datetime.utcnow().month - 3)).isoformat(),
                "next_eligible_donation_date": datetime.utcnow().isoformat(), # Eligible now
                "medical_conditions": "None",
                "availability_status": "available",
                "total_donations": 3
            })
            
            # Seed a sample Blood Bank
            bb_pwd = bcrypt.hashpw("bank123".encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
            bb_user_id = os.urandom(12).hex()
            self.data["users"].append({
                "_id": bb_user_id,
                "full_name": "Central Blood Bank",
                "email": "contact@centralbloodbank.org",
                "phone_number": "5556667777",
                "password": bb_pwd,
                "role": "blood_bank",
                "account_status": "active",
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat()
            })
            self.data["blood_banks"].append({
                "_id": os.urandom(12).hex(),
                "user_id": bb_user_id,
                "bank_name": "Central Blood Bank",
                "address": "789 Red Cross Ave",
                "city": "Metropolis",
                "state": "StateX",
                "pincode": "123456",
                "contact_number": "5556667777"
            })
            
            self._save()

    def _match_query(self, doc, query):
        for k, v in query.items():
            if k == "_id":
                if doc.get("_id") != str(v) and doc.get("_id") != v:
                    return False
            elif isinstance(v, dict):
                # E.g. {"$in": [...]}, {"$ne": ...}
                doc_val = doc.get(k)
                for op, val in v.items():
                    if op == "$in":
                        if doc_val not in val:
                            return False
                    elif op == "$ne":
                        if doc_val == val:
                            return False
                    elif op == "$regex":
                        import re
                        pattern = re.compile(val, re.IGNORECASE)
                        if not doc_val or not re.search(pattern, str(doc_val)):
                            return False
                    elif op == "$gt":
                        if not doc_val or doc_val <= val:
                            return False
                    elif op == "$lt":
                        if not doc_val or doc_val >= val:
                            return False
            else:
                if doc.get(k) != v:
                    return False
        return True

    def find_one(self, collection_name, query):
        coll = self.data.get(collection_name, [])
        for doc in coll:
            if self._match_query(doc, query):
                return json.loads(json.dumps(doc))  # Return copy
        return None

    def find(self, collection_name, query, sort=None, limit=None, skip=None):
        coll = self.data.get(collection_name, [])
        results = []
        for doc in coll:
            if self._match_query(doc, query):
                results.append(json.loads(json.dumps(doc)))
        
        if sort:
            # Sort is a list of tuples e.g. [("created_at", -1)]
            for field, order in reversed(sort): # reversed order so first sort is primary key
                results.sort(key=lambda x: x.get(field, ""), reverse=(order == -1))
        
        if skip:
            results = results[skip:]
        if limit:
            results = results[:limit]
            
        return results

    def insert_one(self, collection_name, document):
        if collection_name not in self.data:
            self.data[collection_name] = []
        doc = json.loads(json.dumps(document)) # Clean copy
        if "_id" not in doc:
            doc["_id"] = os.urandom(12).hex()
        elif isinstance(doc["_id"], ObjectId):
            doc["_id"] = str(doc["_id"])
            
        # Serialize datetime objects if any
        for k, v in doc.items():
            if isinstance(v, datetime):
                doc[k] = v.isoformat()
                
        self.data[collection_name].append(doc)
        self._save()
        return doc["_id"]

    def update_one(self, collection_name, query, update, upsert=False):
        coll = self.data.get(collection_name, [])
        doc_found = None
        for doc in coll:
            if self._match_query(doc, query):
                doc_found = doc
                break
        
        if not doc_found:
            if upsert:
                # Basic upsert
                new_doc = {}
                for k, v in query.items():
                    if not k.startswith("$"):
                        new_doc[k] = v
                
                # Apply set in update
                if "$set" in update:
                    for k, v in update["$set"].items():
                        new_doc[k] = v
                self.insert_one(collection_name, new_doc)
                return True
            return False

        # Apply operators
        if "$set" in update:
            for k, v in update["$set"].items():
                if isinstance(v, datetime):
                    v = v.isoformat()
                doc_found[k] = v
        if "$inc" in update:
            for k, v in update["$inc"].items():
                doc_found[k] = doc_found.get(k, 0) + v
        if "$unset" in update:
            for k in update["$unset"]:
                if k in doc_found:
                    del doc_found[k]
                    
        self._save()
        return True

    def delete_one(self, collection_name, query):
        coll = self.data.get(collection_name, [])
        for idx, doc in enumerate(coll):
            if self._match_query(doc, query):
                coll.pop(idx)
                self._save()
                return True
        return False

    def count_documents(self, collection_name, query):
        coll = self.data.get(collection_name, [])
        count = 0
        for doc in coll:
            if self._match_query(doc, query):
                count += 1
        return count


# Wrapper over real MongoClient vs MockDB
class DatabaseConnection:
    def __init__(self):
        self.mode = config.DB_MODE
        self.client = None
        self.db = None
        self.mock_db = None

        if self.mode in ("real", "mongodb"):
            try:
                self.client = pymongo.MongoClient(config.MONGODB_URL, serverSelectionTimeoutMS=2000)
                # Confirm connection
                self.client.server_info()
                self.db = self.client[config.DB_NAME]
                self.mode = "real"
                self._create_indexes()
                
                # Seed or update admin user in real MongoDB to align with config credentials
                admin_doc = self.db["users"].find_one({"role": "admin"})
                import bcrypt
                hashed = bcrypt.hashpw(config.ADMIN_PASSWORD.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
                if not admin_doc:
                    admin_doc = {
                        "full_name": "System Administrator",
                        "email": config.ADMIN_EMAIL,
                        "phone_number": "1234567890",
                        "password": hashed,
                        "role": "admin",
                        "account_status": "active",
                        "created_at": datetime.utcnow().isoformat(),
                        "updated_at": datetime.utcnow().isoformat()
                    }
                    self.db["users"].insert_one(admin_doc)
                    print("Seeded default admin user to MongoDB.")
                else:
                    self.db["users"].update_one(
                        {"_id": admin_doc["_id"]},
                        {"$set": {
                            "email": config.ADMIN_EMAIL,
                            "password": hashed,
                            "updated_at": datetime.utcnow().isoformat()
                        }}
                    )
                    print("Synchronized admin credentials in MongoDB with config values.")

                # Seed initial blood inventory check
                if self.db["blood_inventory"].count_documents({}) == 0:
                    groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
                    for grp in groups:
                        self.db["blood_inventory"].insert_one({
                            "blood_group": grp,
                            "available_units": 15 if "+" in grp else 5,
                            "reserved_units": 0,
                            "expiry_date": (datetime.utcnow().replace(year=datetime.utcnow().replace(year=datetime.utcnow().year + 1).year)).isoformat() if hasattr(datetime.utcnow(), 'replace') else (datetime.utcnow()).isoformat(),
                            "last_updated": datetime.utcnow().isoformat()
                        })
                    print("Seeded baseline blood inventory to MongoDB.")
                
                print("Connected to MongoDB successfully.")
            except Exception as e:
                print(f"MongoDB connection failed: {e}. Falling back to MockDB.")
                self.mode = "mock"
                self.mock_db = MockDB()
        else:
            self.mock_db = MockDB()
            print("Running in MOCK database mode.")

    def _create_indexes(self):
        # Create indexes for speed
        self.db["users"].create_index("email", unique=True)
        self.db["users"].create_index("phone_number")
        self.db["donors"].create_index("blood_group")
        self.db["donors"].create_index("city")
        self.db["blood_requests"].create_index("status")

    def get_collection(self, name):
        return name

    def find_one(self, collection_name, query):
        # Convert ObjectId in query if real
        if self.mode == "real":
            real_query = {}
            for k, v in query.items():
                if k == "_id" and isinstance(v, str) and len(v) == 24:
                    real_query[k] = ObjectId(v)
                else:
                    real_query[k] = v
            res = self.db[collection_name].find_one(real_query)
            return db_serialize(res)
        else:
            return self.mock_db.find_one(collection_name, query)

    def find(self, collection_name, query, sort=None, limit=None, skip=None):
        if self.mode == "real":
            real_query = {}
            for k, v in query.items():
                if k == "_id" and isinstance(v, str) and len(v) == 24:
                    real_query[k] = ObjectId(v)
                else:
                    real_query[k] = v
            cursor = self.db[collection_name].find(real_query)
            if sort:
                cursor = cursor.sort(sort)
            if skip:
                cursor = cursor.skip(skip)
            if limit:
                cursor = cursor.limit(limit)
            return db_serialize(list(cursor))
        else:
            return self.mock_db.find(collection_name, query, sort, limit, skip)

    def insert_one(self, collection_name, document):
        if self.mode == "real":
            doc = dict(document)
            res = self.db[collection_name].insert_one(doc)
            return str(res.inserted_id)
        else:
            return self.mock_db.insert_one(collection_name, document)

    def update_one(self, collection_name, query, update, upsert=False):
        if self.mode == "real":
            real_query = {}
            for k, v in query.items():
                if k == "_id" and isinstance(v, str) and len(v) == 24:
                    real_query[k] = ObjectId(v)
                else:
                    real_query[k] = v
            res = self.db[collection_name].update_one(real_query, update, upsert=upsert)
            return res.modified_count > 0 or res.upserted_id is not None
        else:
            return self.mock_db.update_one(collection_name, query, update, upsert)

    def delete_one(self, collection_name, query):
        if self.mode == "real":
            real_query = {}
            for k, v in query.items():
                if k == "_id" and isinstance(v, str) and len(v) == 24:
                    real_query[k] = ObjectId(v)
                else:
                    real_query[k] = v
            res = self.db[collection_name].delete_one(real_query)
            return res.deleted_count > 0
        else:
            return self.mock_db.delete_one(collection_name, query)

    def count_documents(self, collection_name, query):
        if self.mode == "real":
            real_query = {}
            for k, v in query.items():
                if k == "_id" and isinstance(v, str) and len(v) == 24:
                    real_query[k] = ObjectId(v)
                else:
                    real_query[k] = v
            return self.db[collection_name].count_documents(real_query)
        else:
            return self.mock_db.count_documents(collection_name, query)

    def aggregate(self, collection_name, pipeline):
        if self.mode == "real":
            res = self.db[collection_name].aggregate(pipeline)
            return db_serialize(list(res))
        else:
            # We need simple group-by/sum/count for mock-analytics reports
            # Let's support the specific aggregation queries we'll run
            # e.g., groups by blood_group or roles
            # Let's inspect the pipeline
            data = self.mock_db.data.get(collection_name, [])
            
            # Simple aggregation simulation
            # We check the pipeline stages
            results = data
            for stage in pipeline:
                if "$match" in stage:
                    match_query = stage["$match"]
                    matched_res = []
                    for doc in results:
                        if self.mock_db._match_query(doc, match_query):
                            matched_res.append(doc)
                    results = matched_res
                elif "$group" in stage:
                    group_stage = stage["$group"]
                    group_id = group_stage.get("_id") # e.g. "$blood_group"
                    group_field = None
                    if isinstance(group_id, str) and group_id.startswith("$"):
                        group_field = group_id[1:]
                        
                    accumulator_field = None
                    accumulator_op = None
                    accumulator_source = None
                    
                    for key, val in group_stage.items():
                        if key != "_id":
                            accumulator_field = key
                            if isinstance(val, dict):
                                for op, expr in val.items():
                                    accumulator_op = op # e.g. "$sum"
                                    accumulator_source = expr # e.g. 1 or "$available_units"
                                    
                    groups = {}
                    for doc in results:
                        key_val = doc.get(group_field) if group_field else "all"
                        if key_val not in groups:
                            groups[key_val] = {
                                "_id": key_val,
                                accumulator_field: 0
                            }
                        if accumulator_op == "$sum":
                            if isinstance(accumulator_source, int):
                                groups[key_val][accumulator_field] += accumulator_source
                            elif isinstance(accumulator_source, str) and accumulator_source.startswith("$"):
                                src_field = accumulator_source[1:]
                                groups[key_val][accumulator_field] += doc.get(src_field, 0)
                                
                    results = list(groups.values())
            return results

db = DatabaseConnection()
