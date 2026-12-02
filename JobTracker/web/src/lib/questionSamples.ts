import type { InterviewQuestionCategory, InterviewQuestionDifficulty } from "./types";

export interface InterviewQuestionSample {
  id: string;
  category: InterviewQuestionCategory;
  question: string;
  difficulty: InterviewQuestionDifficulty;
}

export const INTERVIEW_QUESTION_SAMPLES: InterviewQuestionSample[] = [
  { id: "sample-technical-put-patch", category: "Technical", question: "What is the difference between PUT and PATCH?", difficulty: "Easy" },
  { id: "sample-technical-status-codes", category: "Technical", question: "What do the common HTTP status-code groups 2xx, 3xx, 4xx, and 5xx represent?", difficulty: "Easy" },
  { id: "sample-technical-api-contract", category: "Technical", question: "What is an API contract, and how would you validate that an API follows it?", difficulty: "Medium" },
  { id: "sample-technical-ssl", category: "Technical", question: "How do you handle SSL certificates when testing with Selenium?", difficulty: "Medium" },
  { id: "sample-technical-frames", category: "Technical", question: "How would you test frames that become available a few seconds after a page loads?", difficulty: "Hard" },
  { id: "sample-technical-stale", category: "Technical", question: "What causes a stale element reference, and how do you handle it reliably?", difficulty: "Medium" },
  { id: "sample-technical-performance", category: "Technical", question: "How do load, stress, and volume testing differ?", difficulty: "Easy" },
  { id: "sample-technical-nested-payload", category: "Technical", question: "How do you validate large, nested request and response payloads?", difficulty: "Medium" },
  { id: "sample-technical-token", category: "Technical", question: "How would you test an access token that is repeatedly renewed while it is in use?", difficulty: "Hard" },
  { id: "sample-technical-response-db", category: "Technical", question: "How would you compare API response data with records stored in a database?", difficulty: "Hard" },

  { id: "sample-java-oop", category: "Java", question: "Which object-oriented programming concepts do you use in an automation framework?", difficulty: "Easy" },
  { id: "sample-java-encapsulation", category: "Java", question: "How have you applied encapsulation in a test automation framework?", difficulty: "Medium" },
  { id: "sample-java-overload-override", category: "Java", question: "What is the difference between method overloading and method overriding?", difficulty: "Easy" },
  { id: "sample-java-interface-abstract", category: "Java", question: "How does an interface differ from an abstract class, including Java 8 default methods?", difficulty: "Medium" },
  { id: "sample-java-arraylist-linkedlist", category: "Java", question: "How do ArrayList and LinkedList differ, and when would you use each?", difficulty: "Medium" },
  { id: "sample-java-hashmap", category: "Java", question: "How do you traverse a HashMap and retrieve its keys and values?", difficulty: "Easy" },
  { id: "sample-java-equals-hashcode", category: "Java", question: "What is the contract between equals() and hashCode()?", difficulty: "Medium" },
  { id: "sample-java-comparable-comparator", category: "Java", question: "What is the difference between Comparable and Comparator?", difficulty: "Medium" },
  { id: "sample-java-concurrency", category: "Java", question: "What are multithreading and synchronization, and when would you use them?", difficulty: "Hard" },
  { id: "sample-java-static-final", category: "Java", question: "What do the static and final keywords mean in Java?", difficulty: "Easy" },

  { id: "sample-hr-challenge", category: "HR", question: "Tell me about a difficult challenge you handled at work and how you approached it.", difficulty: "Medium" },
  { id: "sample-hr-disagreement", category: "HR", question: "How do you respond when a client or teammate disagrees with your proposed solution?", difficulty: "Medium" },
  { id: "sample-hr-learning", category: "HR", question: "What have you learned recently, and how have you applied it to your work?", difficulty: "Easy" },
  { id: "sample-hr-influence", category: "HR", question: "How have you improved quality across teams without slowing down delivery?", difficulty: "Hard" },
  { id: "sample-hr-motivation", category: "HR", question: "Why are you interested in a senior QA automation or quality leadership role?", difficulty: "Easy" },

  { id: "sample-program-duplicates", category: "Programming/Coding", question: "Write a program to remove duplicate characters from a string.", difficulty: "Easy" },
  { id: "sample-program-first-repeat", category: "Programming/Coding", question: "Write a program to find the first repeating character in a string.", difficulty: "Easy" },
  { id: "sample-program-random-string", category: "Programming/Coding", question: "Generate a random string of length 8–20 with uppercase, lowercase, numeric, and special characters.", difficulty: "Medium" },
  { id: "sample-program-sort-array", category: "Programming/Coding", question: "Write a program to sort an integer array in descending order.", difficulty: "Easy" },
  { id: "sample-program-longest-substring", category: "Programming/Coding", question: "Find the longest substring that contains no repeated characters.", difficulty: "Hard" },
  { id: "sample-program-min-max", category: "Programming/Coding", question: "Find the minimum and maximum values in an array and return their sum.", difficulty: "Easy" },
  { id: "sample-program-char-count", category: "Programming/Coding", question: "Count how many times each character appears in a string.", difficulty: "Medium" },
  { id: "sample-program-third-highest", category: "Programming/Coding", question: "Find the third-highest distinct number in an integer array.", difficulty: "Medium" },
  { id: "sample-program-missing-number", category: "Programming/Coding", question: "Find the missing number in an array containing values from 1 to N.", difficulty: "Medium" },
  { id: "sample-program-reverse-recursion", category: "Programming/Coding", question: "Reverse a string using recursion.", difficulty: "Medium" },
  { id: "sample-program-cycle", category: "Programming/Coding", question: "Write a program to detect a cycle in a linked list.", difficulty: "Hard" },
  { id: "sample-program-rotate-array", category: "Programming/Coding", question: "Rotate an array to the right by K positions.", difficulty: "Medium" },
  { id: "sample-program-stack-queue", category: "Programming/Coding", question: "Implement a stack and a queue, then explain their main operations.", difficulty: "Medium" },
  { id: "sample-program-sql-manager", category: "Programming/Coding", question: "Write a SQL query that returns each employee name with their manager name.", difficulty: "Medium" },
];
